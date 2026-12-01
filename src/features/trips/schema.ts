import { z } from "zod";
import { currencySchema, dateStr, idSchema, money, optText, shareFields } from "@/lib/records";

export const TRIP_STATUS = {
  planning: "Planning",
  booked: "Booked",
  ongoing: "Ongoing",
  completed: "Completed",
  cancelled: "Cancelled",
} as const;

export const TRIP_EXPENSE_CATEGORIES = {
  transport: "Flights & transport",
  stay: "Stay",
  food: "Food",
  activities: "Activities",
  shopping: "Shopping",
  visa: "Visa",
  insurance: "Insurance",
  other: "Other",
} as const;

type Status = keyof typeof TRIP_STATUS;
type Cat = keyof typeof TRIP_EXPENSE_CATEGORIES;

export const tripSchema = z
  .object({
    id: idSchema.optional(),
    title: z.string().trim().min(1, "Give the trip a name").max(80),
    destination: z.string().trim().min(1, "Where are you going?").max(120),
    start_date: dateStr(),
    end_date: dateStr(),
    budget: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().min(0).max(9_999_999_999)),
    currency: currencySchema,
    status: z.enum(Object.keys(TRIP_STATUS) as [Status, ...Status[]]),
    notes: optText(2000),
    ...shareFields,
  })
  .refine((v) => v.end_date >= v.start_date, { message: "End date must be on or after the start date", path: ["end_date"] });

export const tripExpenseSchema = z.object({
  id: idSchema.optional(),
  trip_id: idSchema,
  expense_date: dateStr(),
  category: z.enum(Object.keys(TRIP_EXPENSE_CATEGORIES) as [Cat, ...Cat[]]),
  description: optText(120),
  amount: money(),
  currency: currencySchema,
});

export const itinerarySchema = z.object({
  id: idSchema.optional(),
  trip_id: idSchema,
  item_date: dateStr(),
  start_time: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  title: z.string().trim().min(1, "What's the plan?").max(120),
  location: optText(160),
  notes: optText(1000),
});

export const packingSchema = z.object({
  trip_id: idSchema,
  item: z.string().trim().min(1, "Item name").max(80),
  category: optText(40),
  quantity: z.coerce.number().int().min(1).max(99),
  assigned_to: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export type TripInput = z.input<typeof tripSchema>;
export type TripValues = z.output<typeof tripSchema>;
export type TripExpenseInput = z.input<typeof tripExpenseSchema>;
export type TripExpenseValues = z.output<typeof tripExpenseSchema>;
export type ItineraryInput = z.input<typeof itinerarySchema>;
export type ItineraryValues = z.output<typeof itinerarySchema>;
export type PackingInput = z.input<typeof packingSchema>;
export type PackingValues = z.output<typeof packingSchema>;

export interface TripRow {
  id: string;
  owner_id: string;
  visibility: "private" | "family" | "selected";
  shared_with: string[];
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  budget: number;
  currency: "SGD" | "INR";
  status: Status;
  notes: string | null;
}

export interface TripExpenseRow {
  id: string;
  trip_id: string;
  expense_date: string;
  category: Cat;
  description: string | null;
  amount: number;
  currency: "SGD" | "INR";
}

export interface ItineraryRow {
  id: string;
  trip_id: string;
  item_date: string;
  start_time: string | null;
  title: string;
  location: string | null;
  notes: string | null;
}

export interface PackingRow {
  id: string;
  trip_id: string;
  item: string;
  category: string | null;
  quantity: number;
  assigned_to: string | null;
  is_packed: boolean;
  assignee: { full_name: string } | null;
}

export const PACKING_PRESET = [
  "Passports",
  "Visa / tickets",
  "Phone chargers",
  "Power adapter",
  "Medicines",
  "Toiletries",
  "Clothes",
  "Sunscreen",
  "Snacks for kids",
  "Travel insurance docs",
];
