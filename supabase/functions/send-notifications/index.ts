// =============================================================================
// VALVIYAZH · Edge Function: send-notifications
// Called every 15 minutes by pg_cron (see supabase/migrations/007_cron.sql).
// 1) Sends queued reminder EMAILS through an SMTP mailbox (e.g. Hostinger email:
//    SMTP_HOST=smtp.hostinger.com, SMTP_PORT=465, SMTP_USER, SMTP_PASS) or, if no
//    SMTP is configured, through Resend (RESEND_API_KEY).
// 2) Sends queued PHONE PUSH notifications (Web Push) to every device a user
//    has enabled.
//
// Secrets (Supabase Dashboard → Edge Functions → Secrets):
//   CRON_SECRET        same random string stored in Vault by 007_cron.sql
//   RESEND_API_KEY     from resend.com (optional — emails are skipped without it)
//   EMAIL_FROM         e.g.  VALVIYAZH <reminders@your-domain.com>
//   APP_URL            e.g.  https://valviyazh.vercel.app
//   VAPID_PUBLIC_KEY   same as NEXT_PUBLIC_VAPID_PUBLIC_KEY in the web app
//   VAPID_PRIVATE_KEY  same as VAPID_PRIVATE_KEY in the web app
//   VAPID_SUBJECT      e.g.  mailto:you@example.com
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
//
// Deploy with "Verify JWT" turned OFF (it is protected by CRON_SECRET instead).
// =============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import nodemailer from "npm:nodemailer@6.9.16";

type Claimed = { id: string; user_id: string; title: string; body: string | null; link: string | null };
type ClaimedEmail = Claimed & { email: string | null; full_name: string | null; is_active: boolean };

const env = (k: string) => Deno.env.get(k) ?? "";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function emailHtml(n: ClaimedEmail, appUrl: string) {
  const url = appUrl + (n.link ?? "/notifications");
  return `<!doctype html><html><body style="margin:0;background:#f7f4fc;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #ede7f8">
    <tr><td style="background:#24104f;padding:18px 24px">
      <span style="font-family:Georgia,serif;font-size:22px;font-weight:bold;letter-spacing:2px;color:#e6bd57">VALVIYAZH</span>
      <div style="color:#f2d488;font-size:12px;margin-top:2px">Your Life. Your Family. Your Future.</div>
    </td></tr>
    <tr><td style="padding:24px">
      <p style="margin:0 0 8px;color:#64748b;font-size:13px">Hi ${escapeHtml(n.full_name || "there")},</p>
      <h1 style="margin:0 0 8px;font-size:18px;color:#1b0b3a">${escapeHtml(n.title)}</h1>
      ${n.body ? `<p style="margin:0 0 20px;font-size:15px;color:#334155;line-height:1.5">${escapeHtml(n.body)}</p>` : ""}
      <a href="${url}" style="display:inline-block;background:#d4a437;color:#1b0b3a;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:8px">Open VALVIYAZH</a>
    </td></tr>
    <tr><td style="padding:14px 24px;border-top:1px solid #ede7f8;color:#94a3b8;font-size:11px">
      Private family reminder from VALVIYAZH.
    </td></tr>
  </table></td></tr></table></body></html>`;
}

/**
 * Email sender: Hostinger (or any) SMTP mailbox when SMTP_* is set,
 * otherwise Resend's HTTP API when RESEND_API_KEY is set.
 */
function makeMailer(): ((to: string, subject: string, html: string) => Promise<void>) | null {
  const from = env("EMAIL_FROM");
  if (!from) return null;
  if (env("SMTP_HOST") && env("SMTP_USER") && env("SMTP_PASS")) {
    const port = Number(env("SMTP_PORT") || "465");
    const transport = nodemailer.createTransport({
      host: env("SMTP_HOST"),
      port,
      secure: port === 465,
      auth: { user: env("SMTP_USER"), pass: env("SMTP_PASS") },
    });
    return async (to, subject, html) => {
      await transport.sendMail({ from, to, subject, html });
    };
  }
  const apiKey = env("RESEND_API_KEY");
  if (apiKey) {
    return async (to, subject, html) => {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, html }),
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    };
  }
  return null;
}

async function sendEmails(supabase: ReturnType<typeof createClient>) {
  const send = makeMailer();
  const appUrl = env("APP_URL").replace(/\/$/, "");
  const { data, error } = await supabase.rpc("claim_pending_emails", { p_limit: 50 });
  if (error) throw error;
  const rows = (data ?? []) as ClaimedEmail[];
  let sent = 0;

  for (const n of rows) {
    if (!send) {
      await supabase.from("notifications").update({ email_status: "skipped", email_error: "Email not configured" }).eq("id", n.id);
      continue;
    }
    if (!n.is_active || !n.email) {
      await supabase.from("notifications").update({ email_status: "skipped" }).eq("id", n.id);
      continue;
    }
    try {
      await send(n.email, n.title, emailHtml(n, appUrl));
      await supabase
        .from("notifications")
        .update({ email_status: "sent", email_sent_at: new Date().toISOString(), email_error: null })
        .eq("id", n.id);
      sent++;
    } catch (e) {
      await supabase
        .from("notifications")
        .update({ email_status: "failed", email_error: String(e).slice(0, 500) })
        .eq("id", n.id);
    }
  }
  return { claimed: rows.length, sent };
}

async function sendPushes(supabase: ReturnType<typeof createClient>) {
  const pub = env("VAPID_PUBLIC_KEY");
  const priv = env("VAPID_PRIVATE_KEY");
  if (!pub || !priv) return { claimed: 0, sent: 0, note: "VAPID keys not set" };
  webpush.setVapidDetails(env("VAPID_SUBJECT") || "mailto:admin@example.com", pub, priv);

  const { data, error } = await supabase.rpc("claim_pending_pushes", { p_limit: 100 });
  if (error) throw error;
  const rows = (data ?? []) as Claimed[];
  if (!rows.length) return { claimed: 0, sent: 0 };

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);

  let sent = 0;
  for (const n of rows) {
    const mine = (subs ?? []).filter((s) => s.user_id === n.user_id);
    if (!mine.length) {
      await supabase.from("notifications").update({ push_status: "skipped" }).eq("id", n.id);
      continue;
    }
    const payload = JSON.stringify({ title: n.title, body: n.body ?? "", url: n.link ?? "/notifications", tag: n.id });
    let ok = 0;
    for (const s of mine) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 60 * 60 * 24, urgency: "high" },
        );
        ok++;
        await supabase.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("id", s.id);
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          // Device unsubscribed / app removed — forget it.
          await supabase.from("push_subscriptions").delete().eq("id", s.id);
        }
      }
    }
    await supabase
      .from("notifications")
      .update({ push_status: ok ? "sent" : "failed", push_sent_at: ok ? new Date().toISOString() : null })
      .eq("id", n.id);
    if (ok) sent++;
  }
  return { claimed: rows.length, sent };
}

Deno.serve(async (req) => {
  const secret = env("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const result: Record<string, unknown> = {};
  try {
    result.email = await sendEmails(supabase);
  } catch (e) {
    result.emailError = String(e);
  }
  try {
    result.push = await sendPushes(supabase);
  } catch (e) {
    result.pushError = String(e);
  }

  return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
});
