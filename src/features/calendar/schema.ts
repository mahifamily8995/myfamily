import { z } from "zod";
import { dateStr, idSchema, optText, shareFields } from "@/lib/records";

export const EVENT_TYPES = {
  event: "Event",
  birthday: "Birthday",
  anniversary: "Anniversary",
  appointment: "Appointment",
  holiday: "Holiday",
  other: "Other",
} as const;
type EventType = keyof typeof EVENT_TYPES;

const optTime = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{2}:\d{2}$/.test(v), "Invalid time");

export const eventSchema = z
  .object({
    id: idSchema.optional(),
    title: z.string().trim().min(1, "Title is required").max(120),
    description: optText(2000),
    event_type: z.enum(Object.keys(EVENT_TYPES) as [EventType, ...EventType[]]),
    all_day: z.boolean(),
    start_date: dateStr(),
    start_time: optTime,
    end_date: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    end_time: optTime,
    location: optText(160),
    repeat_yearly: z.boolean(),
    email_reminder: z.boolean(),
    ...shareFields,
  })
  .refine((v) => v.all_day || !!v.start_time, { message: "Pick a start time", path: ["start_time"] })
  .refine(
    (v) => {
      const end = v.end_date ?? v.start_date;
      if (end < v.start_date) return false;
      if (!v.all_day && v.end_time && end === v.start_date && v.start_time) return v.end_time > v.start_time;
      return true;
    },
    { message: "End must be after the start", path: ["end_date"] },
  );

export type EventInput = z.input<typeof eventSchema>;
export type EventValues = z.output<typeof eventSchema>;

export interface EventRow {
  id: string;
  owner_id: string;
  visibility: "private" | "family" | "selected";
  shared_with: string[];
  title: string;
  description: string | null;
  event_type: EventType;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  location: string | null;
  repeat_yearly: boolean;
  email_reminder: boolean;
}

/** Colour + marker for each calendar item type (validated palette, see README). */
export const ITEM_STYLE: Record<string, { group: string; color: string; mark: string; outline?: boolean; muted?: boolean }> = {
  event: { group: "events", color: "#5b34a8", mark: "📌" },
  appointment: { group: "events", color: "#5b34a8", mark: "🩺" },
  holiday: { group: "events", color: "#5b34a8", mark: "🏖️" },
  other: { group: "events", color: "#5b34a8", mark: "📌" },
  birthday: { group: "celebrations", color: "#a16207", mark: "🎂" },
  anniversary: { group: "celebrations", color: "#a16207", mark: "💐" },
  activity: { group: "kids", color: "#0284c7", mark: "🎵" },
  child_date: { group: "kids", color: "#0284c7", mark: "🏫" },
  trip: { group: "trips", color: "#db2777", mark: "✈️" },
  emi: { group: "due", color: "#dc2626", mark: "⚠", outline: true },
  fee: { group: "due", color: "#dc2626", mark: "⚠", outline: true },
  emi_paid: { group: "paid", color: "#64748b", mark: "✓", muted: true },
};

export const LEGEND = [
  { label: "Family events", color: "#5b34a8", mark: "📌" },
  { label: "Birthdays & anniversaries", color: "#a16207", mark: "🎂" },
  { label: "Kids: classes & school", color: "#0284c7", mark: "🎵" },
  { label: "Trips", color: "#db2777", mark: "✈️" },
  { label: "Due (EMI / fees)", color: "#dc2626", mark: "⚠", outline: true },
  { label: "Paid", color: "#64748b", mark: "✓", muted: true },
];
