"use server";

import { revalidatePath } from "next/cache";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema, normalizeShare } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionResult } from "@/lib/utils";
import { activitySchema, type ActivityInput } from "./schema";

function refresh() {
  revalidatePath("/activities");
  revalidatePath("/calendar");
  revalidatePath("/children", "layout");
}

export async function saveActivityAction(input: ActivityInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("activities", "edit"))) return fail(NO_ACCESS);
  const parsed = activitySchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, schedules, ...values } = normalizeShare(parsed.data);
  if (values.child_id && !idSchema.safeParse(values.child_id).success) return fail("Invalid child.");

  const res = await saveRow("activities", id, values);
  if (!res.ok || !res.data) return res;
  const activityId = res.data.id;

  // Replace the weekly schedule.
  const supabase = await createClient();
  const { error: delErr } = await supabase.from("activity_schedules").delete().eq("activity_id", activityId);
  if (delErr) return fail(dbError(delErr));
  if (schedules.length) {
    const { error } = await supabase
      .from("activity_schedules")
      .insert(schedules.map((s) => ({ ...s, activity_id: activityId })));
    if (error) return fail(dbError(error));
  }
  refresh();
  return res;
}

export async function deleteActivityAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("activities", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("activities", id);
  if (res.ok) refresh();
  return res;
}
