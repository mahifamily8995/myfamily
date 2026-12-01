"use server";

import { revalidatePath } from "next/cache";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema } from "@/lib/records";
import { localInputToISO } from "@/lib/format";
import { fail, type ActionResult } from "@/lib/utils";
import { reminderSchema, type ReminderInput } from "./schema";

export async function saveReminderAction(input: ReminderInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("reminders", "edit"))) return fail(NO_ACCESS);
  const parsed = reminderSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, remind_at_local, ...v } = parsed.data;
  const remind_at = localInputToISO(remind_at_local);
  if (v.recurrence === "none" && v.is_active && new Date(remind_at).getTime() < Date.now() - 60_000) {
    return fail("That time is in the past. Pick a future time.");
  }
  const res = await saveRow("reminders", id, { ...v, remind_at });
  if (res.ok) revalidatePath("/reminders");
  return res;
}

export async function setReminderActiveAction(id: string, active: boolean): Promise<ActionResult> {
  if (!(await checkModule("reminders", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await saveRow("reminders", id, { is_active: active });
  if (res.ok) revalidatePath("/reminders");
  return res.ok ? { ok: true } : res;
}

export async function deleteReminderAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("reminders", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("reminders", id);
  if (res.ok) revalidatePath("/reminders");
  return res;
}
