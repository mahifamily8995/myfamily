"use server";

import { revalidatePath } from "next/cache";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema, normalizeShare } from "@/lib/records";
import { fail, type ActionResult } from "@/lib/utils";
import { accountSchema, incomeSchema, type AccountInput, type IncomeInput } from "./schema";

export async function saveAccountAction(input: AccountInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("finance", "edit"))) return fail(NO_ACCESS);
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = normalizeShare(parsed.data);
  const res = await saveRow("fin_accounts", id, values);
  if (res.ok) revalidatePath("/finance");
  return res;
}

export async function deleteAccountAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("finance", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("fin_accounts", id);
  if (res.ok) revalidatePath("/finance");
  return res;
}

export async function saveIncomeAction(input: IncomeInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("finance", "edit"))) return fail(NO_ACCESS);
  const parsed = incomeSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = normalizeShare(parsed.data);
  if (values.received_by && !idSchema.safeParse(values.received_by).success) return fail("Invalid member.");
  const res = await saveRow("fin_income", id, values);
  if (res.ok) revalidatePath("/finance");
  return res;
}

export async function deleteIncomeAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("finance", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("fin_income", id);
  if (res.ok) revalidatePath("/finance");
  return res;
}
