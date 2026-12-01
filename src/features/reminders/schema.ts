import { z } from "zod";
import { idSchema, optText } from "@/lib/records";

export const RECURRENCE = {
  none: "Once",
  daily: "Every day",
  weekly: "Every week",
  monthly: "Every month",
  yearly: "Every year",
} as const;
type Recurrence = keyof typeof RECURRENCE;

export const reminderSchema = z.object({
  id: idSchema.optional(),
  title: z.string().trim().min(1, "What should we remind about?").max(120),
  notes: optText(1000),
  remind_at_local: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time"),
  recurrence: z.enum(Object.keys(RECURRENCE) as [Recurrence, ...Recurrence[]]),
  recipient_ids: z.array(z.string().uuid()).min(1, "Choose at least one person"),
  send_email: z.boolean(),
  is_active: z.boolean(),
});

export type ReminderInput = z.input<typeof reminderSchema>;
export type ReminderValues = z.output<typeof reminderSchema>;

export interface ReminderRow {
  id: string;
  owner_id: string;
  title: string;
  notes: string | null;
  recipient_ids: string[];
  remind_at: string;
  recurrence: Recurrence;
  send_email: boolean;
  next_run_at: string | null;
  last_run_at: string | null;
  is_active: boolean;
}
