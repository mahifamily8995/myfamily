"use server";

import { revalidatePath } from "next/cache";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema, normalizeShare } from "@/lib/records";
import { fail, type ActionResult } from "@/lib/utils";
import { contributionSchema, goalSchema, type ContributionInput, type GoalInput } from "./schema";

function refresh() {
  revalidatePath("/goals");
  revalidatePath("/children", "layout");
}

export async function saveGoalAction(input: GoalInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("goals", "edit"))) return fail(NO_ACCESS);
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = normalizeShare(parsed.data);
  if (values.child_id && !idSchema.safeParse(values.child_id).success) return fail("Invalid child.");
  const res = await saveRow("goals", id, values);
  if (res.ok) refresh();
  return res;
}

export async function deleteGoalAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("goals", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("goals", id);
  if (res.ok) refresh();
  return res;
}

export async function addContributionAction(input: ContributionInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("goals", "edit"))) return fail(NO_ACCESS);
  const parsed = contributionSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const res = await saveRow("goal_contributions", null, parsed.data);
  if (res.ok) refresh();
  return res;
}

export async function deleteContributionAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("goals", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("goal_contributions", id);
  if (res.ok) refresh();
  return res;
}
