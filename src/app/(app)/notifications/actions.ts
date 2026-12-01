"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionResult } from "@/lib/utils";

export async function markReadAction(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", session.userId);
  if (error) return fail(dbError(error));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllReadAction(): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", session.userId)
    .eq("is_read", false);
  if (error) return fail(dbError(error));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function clearReadAction(): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return fail("Please log in again.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("user_id", session.userId)
    .eq("is_read", true);
  if (error) return fail(dbError(error));
  revalidatePath("/", "layout");
  return { ok: true };
}
