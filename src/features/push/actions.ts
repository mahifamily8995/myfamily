"use server";

import { sendNotification, setVapidDetails } from "web-push";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionResult } from "@/lib/utils";

const subSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
  userAgent: z.string().max(300).optional(),
});

/** Save this device's push subscription for the logged-in user. */
export async function savePushSubscriptionAction(input: z.input<typeof subSchema>): Promise<ActionResult> {
  const session = await getSession();
  if (!session?.profile.is_active) return fail("Please log in again.");
  const parsed = subSchema.safeParse(input);
  if (!parsed.success) return fail("Invalid subscription.");
  const { endpoint, keys, userAgent } = parsed.data;

  // A shared phone may already be registered to another family member:
  // move it to whoever is logged in now (needs the service role to remove
  // someone else's row — only this exact endpoint is touched).
  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", endpoint).neq("user_id", session.userId);

  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").upsert(
    { user_id: session.userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, user_agent: userAgent ?? null },
    { onConflict: "endpoint" },
  );
  if (error) return fail(dbError(error));
  return { ok: true };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", session.userId);
  if (error) return fail(dbError(error));
  return { ok: true };
}

/** Sends a test notification to all of the current user's devices. */
export async function sendTestPushAction(): Promise<ActionResult<{ sent: number }>> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return fail("Push keys are not configured on the server (see SETUP.md).");
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);

  const supabase = await createClient();
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", session.userId);
  if (!subs?.length) return fail("This account has no devices with notifications turned on.");

  const payload = JSON.stringify({
    title: "VALVIYAZH test notification ✅",
    body: `Hi ${session.profile.full_name.split(" ")[0] || "there"} — notifications are working on this device.`,
    url: "/notifications",
    tag: "test",
  });

  let sent = 0;
  for (const s of subs) {
    try {
      await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        TTL: 600,
        urgency: "high",
      });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await supabase.from("push_subscriptions").delete().eq("id", s.id);
    }
  }
  if (!sent) return fail("Could not reach your devices. Try turning notifications off and on again.");
  return { ok: true, data: { sent } };
}
