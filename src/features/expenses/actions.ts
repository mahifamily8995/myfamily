"use server";

import { revalidatePath } from "next/cache";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema, normalizeShare } from "@/lib/records";
import { fail, type ActionResult } from "@/lib/utils";
import { expenseSchema, type ExpenseInput } from "./schema";

export async function saveExpenseAction(input: ExpenseInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("expenses", "edit"))) return fail(NO_ACCESS);
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = normalizeShare(parsed.data);

  const res = await saveRow("expenses", id, values);
  if (res.ok) {
    revalidatePath("/expenses");
    revalidatePath("/finance");
  }
  return res;
}

export async function deleteExpenseAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("expenses", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("expenses", id);
  if (res.ok) {
    revalidatePath("/expenses");
    revalidatePath("/finance");
  }
  return res;
}
