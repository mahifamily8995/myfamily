"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { canModify, idSchema, normalizeShare } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import { localInputToISO } from "@/lib/format";
import { dbError, fail, type ActionResult } from "@/lib/utils";
import type { CalendarItem } from "@/types/db";
import { eventSchema, type EventInput, type EventRow } from "./schema";

function refresh() {
  revalidatePath("/calendar");
  revalidatePath("/");
}

const range = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** Merged calendar feed (RLS applies to every source). */
export async function getCalendarItemsAction(from: string, to: string): Promise<ActionResult<CalendarItem[]>> {
  if (!(await checkModule("calendar", "view"))) return fail("No access to the calendar.");
  const parsed = range.safeParse({ from, to });
  if (!parsed.success) return fail("Invalid range.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_items", { p_from: from, p_to: to });
  if (error) return fail(dbError(error));
  return { ok: true, data: (data ?? []) as CalendarItem[] };
}

export async function getEventAction(id: string): Promise<ActionResult<{ event: EventRow; editable: boolean }>> {
  const session = await checkModule("calendar", "view");
  if (!session) return fail("No access to the calendar.");
  if (!idSchema.safeParse(id).success) return fail("Invalid event.");
  const supabase = await createClient();
  const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle<EventRow>();
  if (!data) return fail("Event not found.");
  return { ok: true, data: { event: data, editable: canModify(session, session.access.canEdit, data.owner_id) } };
}

export async function saveEventAction(input: EventInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("calendar", "edit"))) return fail(NO_ACCESS);
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, start_date, start_time, end_date, end_time, ...rest } = normalizeShare(parsed.data);

  const start_at = localInputToISO(`${start_date}T${rest.all_day ? "00:00" : (start_time ?? "00:00")}`);
  let end_at: string | null = null;
  if (rest.all_day) {
    if (end_date && end_date !== start_date) end_at = localInputToISO(`${end_date}T00:00`);
  } else if (end_time || (end_date && end_date !== start_date)) {
    end_at = localInputToISO(`${end_date ?? start_date}T${end_time ?? start_time ?? "00:00"}`);
  }

  const res = await saveRow("events", id, { ...rest, start_at, end_at });
  if (res.ok) refresh();
  return res;
}

export async function deleteEventAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("calendar", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("events", id);
  if (res.ok) refresh();
  return res;
}
