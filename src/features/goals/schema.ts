import { z } from "zod";
import { currencySchema, dateStr, idSchema, optDate, optText, shareFields } from "@/lib/records";

export const GOAL_TYPES = {
  house: "House",
  car: "Car",
  retirement: "Retirement",
  education: "Education",
  travel: "Travel",
  emergency: "Emergency fund",
  wedding: "Wedding",
  other: "Other",
} as const;

type GoalType = keyof typeof GOAL_TYPES;

export const goalSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Name is required").max(80),
  goal_type: z.enum(Object.keys(GOAL_TYPES) as [GoalType, ...GoalType[]]),
  target_amount: z.coerce.number({ message: "Enter a target" }).positive("Enter a target").max(9_999_999_999),
  currency: currencySchema,
  target_date: optDate,
  starting_amount: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().min(0).max(9_999_999_999)),
  child_id: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  status: z.enum(["active", "achieved", "paused"]),
  notes: optText(1000),
  ...shareFields,
});

export const contributionSchema = z.object({
  goal_id: idSchema,
  contribution_date: dateStr(),
  amount: z.coerce
    .number({ message: "Enter an amount" })
    .refine((n) => n !== 0, "Enter an amount")
    .refine((n) => Math.abs(n) <= 9_999_999_999, "Amount is too large"),
  notes: optText(200),
});

export type GoalInput = z.input<typeof goalSchema>;
export type GoalValues = z.output<typeof goalSchema>;
export type ContributionInput = z.input<typeof contributionSchema>;
export type ContributionValues = z.output<typeof contributionSchema>;

export interface GoalRow {
  id: string;
  owner_id: string;
  visibility: "private" | "family" | "selected";
  shared_with: string[];
  name: string;
  goal_type: GoalType;
  target_amount: number;
  currency: "SGD" | "INR";
  target_date: string | null;
  starting_amount: number;
  child_id: string | null;
  status: "active" | "achieved" | "paused";
  notes: string | null;
  child: { full_name: string } | null;
  goal_contributions: { id: string; contribution_date: string; amount: number; notes: string | null }[];
}

export function goalProgress(g: GoalRow) {
  const saved = Number(g.starting_amount) + g.goal_contributions.reduce((s, c) => s + Number(c.amount), 0);
  const pct = g.target_amount > 0 ? (saved / Number(g.target_amount)) * 100 : 0;
  return { saved, remaining: Math.max(0, Number(g.target_amount) - saved), pct };
}
