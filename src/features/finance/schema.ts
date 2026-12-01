import { z } from "zod";
import { currencySchema, dateStr, idSchema, money, optText, shareFields } from "@/lib/records";

export const ACCOUNT_TYPES = {
  bank: "Bank account",
  savings: "Savings",
  fixed_deposit: "Fixed deposit",
  investment: "Investment",
  retirement: "Retirement (CPF / PF)",
  cash: "Cash",
  other: "Other",
} as const;

export const INCOME_CATEGORIES = {
  salary: "Salary",
  bonus: "Bonus",
  business: "Business",
  rental: "Rental",
  interest: "Interest",
  dividend: "Dividend",
  gift: "Gift",
  other: "Other",
} as const;

export const accountSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Name is required").max(80),
  account_type: z.enum(Object.keys(ACCOUNT_TYPES) as [keyof typeof ACCOUNT_TYPES, ...(keyof typeof ACCOUNT_TYPES)[]]),
  institution: optText(80),
  account_ref: optText(30),
  currency: currencySchema,
  balance: z.coerce.number({ message: "Enter the balance" }).min(-9_999_999_999).max(9_999_999_999),
  as_of_date: dateStr(),
  notes: optText(1000),
  ...shareFields,
});

export const incomeSchema = z.object({
  id: idSchema.optional(),
  income_date: dateStr(),
  source: z.string().trim().min(1, "Source is required").max(80),
  category: z.enum(Object.keys(INCOME_CATEGORIES) as [keyof typeof INCOME_CATEGORIES, ...(keyof typeof INCOME_CATEGORIES)[]]),
  amount: money(),
  currency: currencySchema,
  received_by: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  notes: optText(1000),
  ...shareFields,
});

export type AccountInput = z.input<typeof accountSchema>;
export type AccountValues = z.output<typeof accountSchema>;
export type IncomeInput = z.input<typeof incomeSchema>;
export type IncomeValues = z.output<typeof incomeSchema>;

type Share = { owner_id: string; visibility: "private" | "family" | "selected"; shared_with: string[] };

export interface AccountRow extends Share {
  id: string;
  name: string;
  account_type: keyof typeof ACCOUNT_TYPES;
  institution: string | null;
  account_ref: string | null;
  currency: "SGD" | "INR";
  balance: number;
  as_of_date: string;
  notes: string | null;
}

export interface IncomeRow extends Share {
  id: string;
  income_date: string;
  source: string;
  category: keyof typeof INCOME_CATEGORIES;
  amount: number;
  currency: "SGD" | "INR";
  received_by: string | null;
  notes: string | null;
  receiver: { full_name: string } | null;
}
