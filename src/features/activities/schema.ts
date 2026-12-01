import { z } from "zod";
import { currencySchema, idSchema, optDate, optMoney, optText, shareFields } from "@/lib/records";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const ACTIVITY_TYPES = {
  tuition: "Tuition",
  sports: "Sports",
  swimming: "Swimming",
  music: "Music",
  dance: "Dance",
  art: "Art",
  language: "Language",
  other: "Other",
} as const;

export const FEE_FREQUENCIES = {
  per_session: "per session",
  weekly: "per week",
  monthly: "per month",
  termly: "per term",
  yearly: "per year",
  one_time: "one-time",
} as const;

type ActivityType = keyof typeof ACTIVITY_TYPES;
type FeeFrequency = keyof typeof FEE_FREQUENCIES;

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Pick a time");

export const scheduleSchema = z
  .object({
    weekday: z.coerce.number().int().min(0).max(6),
    start_time: time,
    end_time: time,
  })
  .refine((s) => s.end_time > s.start_time, { message: "End must be after start", path: ["end_time"] });

export const activitySchema = z
  .object({
    id: idSchema.optional(),
    child_id: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    name: z.string().trim().min(1, "Name is required").max(80),
    activity_type: z.enum(Object.keys(ACTIVITY_TYPES) as [ActivityType, ...ActivityType[]]),
    teacher_name: optText(80),
    contact_phone: optText(30),
    contact_email: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || z.string().email().safeParse(v).success, "Invalid email"),
    location: optText(160),
    fee_amount: optMoney,
    currency: currencySchema,
    fee_frequency: z
      .enum([...(Object.keys(FEE_FREQUENCIES) as [FeeFrequency, ...FeeFrequency[]]), ""])
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    start_date: optDate,
    end_date: optDate,
    is_active: z.boolean(),
    notes: optText(1000),
    schedules: z.array(scheduleSchema).max(14),
    ...shareFields,
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    message: "End date must be after the start date",
    path: ["end_date"],
  });

export type ActivityInput = z.input<typeof activitySchema>;
export type ActivityValues = z.output<typeof activitySchema>;

export interface ActivityRow {
  id: string;
  owner_id: string;
  visibility: "private" | "family" | "selected";
  shared_with: string[];
  child_id: string | null;
  name: string;
  activity_type: ActivityType;
  teacher_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  location: string | null;
  fee_amount: number | null;
  currency: "SGD" | "INR";
  fee_frequency: FeeFrequency | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  notes: string | null;
  child: { full_name: string } | null;
  activity_schedules: { id: string; weekday: number; start_time: string; end_time: string }[];
}

/** "16:00:00" → "4:00 pm" */
export function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number) as [number, number];
  const suffix = h >= 12 ? "pm" : "am";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${suffix}`;
}
