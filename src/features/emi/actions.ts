"use server";

import { revalidatePath } from "next/cache";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema, normalizeShare } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionResult } from "@/lib/utils";
import { todayISO } from "@/lib/format";
import { emiSchema, paymentSchema, type EmiInput } from "./schema";

function refresh() {
  revalidatePath("/emi");
  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function saveEmiAction(input: EmiInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkModule("emi", "edit"))) return fail(NO_ACCESS);
  const parsed = emiSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = normalizeShare(parsed.data);
  const res = await saveRow("emis", id, values);
  if (res.ok) refresh();
  return res;
}

export async function deleteEmiAction(id: string): Promise<ActionResult> {
  if (!(await checkModule("emi", "edit"))) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("emis", id);
  if (res.ok) refresh();
  return res;
}

/** Mark a month as paid / unpaid. */
export async function setEmiPaymentAction(
  emiId: string,
  period: string,
  status: "paid" | "unpaid",
): Promise<ActionResult> {
  if (!(await checkModule("emi", "edit"))) return fail(NO_ACCESS);
  const parsed = paymentSchema.safeParse({ emi_id: emiId, period, status });
  if (!parsed.success) return fail("Invalid payment.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("emi_payments")
    .upsert(
      {
        emi_id: emiId,
        period_month: `${period}-01`,
        status,
        paid_on: status === "paid" ? todayISO() : null,
      },
      { onConflict: "emi_id,period_month" },
    )
    .select("id");
  if (error) return fail(dbError(error));
  if (!data?.length) return fail("You can't update this EMI.");
  refresh();
  return { ok: true };
}
