import { z } from "zod";
import { currencySchema, dateStr, idSchema, money, optText, shareFields } from "@/lib/records";

const optUuid = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.string().uuid().safeParse(v).success, "Invalid value");

export const PAYMENT_METHODS = {
  credit_card: "Credit card",
  debit_card: "Debit card",
  cash: "Cash",
  paynow: "PayNow",
  upi: "UPI",
  bank_transfer: "Bank transfer",
  other: "Other",
  card: "Card", // older entries (before credit/debit were split)
} as const;

/** Options offered in the form (the old generic "card" only when editing such an entry). */
export const PAYMENT_METHOD_OPTIONS = (Object.keys(PAYMENT_METHODS) as (keyof typeof PAYMENT_METHODS)[]).filter(
  (k) => k !== "card",
);

export const expenseSchema = z.object({
  id: idSchema.optional(),
  expense_date: dateStr(),
  amount: money(),
  currency: currencySchema,
  category_id: optUuid,
  paid_by: optUuid,
  payment_method: z
    .enum(["credit_card", "debit_card", "card", "cash", "paynow", "upi", "bank_transfer", "other", ""])
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  description: optText(120),
  notes: optText(1000),
  ...shareFields,
});

export type ExpenseInput = z.input<typeof expenseSchema>;
export type ExpenseValues = z.output<typeof expenseSchema>;

export interface ExpenseRow {
  id: string;
  owner_id: string;
  visibility: "private" | "family" | "selected";
  shared_with: string[];
  expense_date: string;
  amount: number;
  currency: "SGD" | "INR";
  category_id: string | null;
  paid_by: string | null;
  payment_method: string | null;
  description: string | null;
  notes: string | null;
  category: { name: string; color: string } | null;
  payer: { full_name: string } | null;
}
