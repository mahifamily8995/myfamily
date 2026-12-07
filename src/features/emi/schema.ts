import { z } from "zod";
import { currencySchema, dateStr, idSchema, money, optDate, optText, shareFields } from "@/lib/records";

export const emiSchema = z
  .object({
    id: idSchema.optional(),
    name: z.string().trim().min(1, "Name is required").max(80),
    lender: optText(80),
    amount: money(),
    currency: currencySchema,
    due_day: z.coerce.number({ message: "Pick a day" }).int().min(1, "1–31").max(31, "1–31"),
    start_date: dateStr("Pick the start date"),
    end_date: optDate,
    status: z.enum(["active", "closed"]),
    remind: z.boolean(),
    email_reminder: z.boolean(),
    notes: optText(1000),
    ...shareFields,
  })
  .refine((v) => !v.end_date || v.end_date >= v.start_date, {
    message: "End date must be after the start date",
    path: ["end_date"],
  });

export const paymentSchema = z.object({
  emi_id: idSchema,
  period: z.string().regex(/^\d{4}-\d{2}$/),
  status: z.enum(["paid", "unpaid"]),
});

export type EmiInput = z.input<typeof emiSchema>;
export type EmiValues = z.output<typeof emiSchema>;

export interface EmiRow {
  id: string;
  owner_id: string;
  visibility: "private" | "family" | "selected";
  shared_with: string[];
  name: string;
  lender: string | null;
  amount: number;
  currency: "SGD" | "INR";
  due_day: number;
  start_date: string;
  end_date: string | null;
  status: "active" | "closed";
  remind: boolean;
  email_reminder: boolean;
  notes: string | null;
  emi_payments: { period_month: string; status: "paid" | "unpaid"; paid_on: string | null }[];
}

/** Due date (YYYY-MM-DD) for an EMI in a given YYYY-MM month (clamped to month end). */
export function dueDateFor(month: string, dueDay: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(Math.min(dueDay, last)).padStart(2, "0")}`;
}

/** Is a payment due for this EMI in this month? */
export function isDueInMonth(emi: Pick<EmiRow, "start_date" | "end_date" | "due_day">, month: string) {
  const due = dueDateFor(month, emi.due_day);
  return due >= emi.start_date && (!emi.end_date || due <= emi.end_date);
}

/** Number of instalments left from `month` (inclusive), or null if open-ended. */
export function remainingInstalments(emi: Pick<EmiRow, "end_date" | "due_day" | "start_date">, month: string) {
  if (!emi.end_date) return null;
  let count = 0;
  let [y, m] = month.split("-").map(Number) as [number, number];
  for (let i = 0; i < 600; i++) {
    const mm = `${y}-${String(m).padStart(2, "0")}`;
    const due = dueDateFor(mm, emi.due_day);
    if (due > emi.end_date) break;
    if (due >= emi.start_date) count++;
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return count;
}
