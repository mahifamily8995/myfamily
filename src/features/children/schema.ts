import { z } from "zod";
import { currencySchema, dateStr, idSchema, optDate, optText, shareFields } from "@/lib/records";

export const childSchema = z.object({
  id: idSchema.optional(),
  full_name: z.string().trim().min(1, "Name is required").max(80),
  date_of_birth: optDate,
  profile_id: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  school: optText(120),
  grade: optText(40),
  academic_year: optText(20),
  notes: optText(2000),
  ...shareFields,
});

export const feeSchema = z.object({
  id: idSchema.optional(),
  child_id: idSchema,
  title: z.string().trim().min(1, "What is this fee for?").max(100),
  amount: z.coerce.number({ message: "Enter an amount" }).min(0).max(9_999_999_999),
  currency: currencySchema,
  due_date: optDate,
  is_paid: z.boolean(),
  paid_on: optDate,
  notes: optText(500),
});

export const childDateSchema = z.object({
  id: idSchema.optional(),
  child_id: idSchema,
  title: z.string().trim().min(1, "Title is required").max(100),
  event_date: dateStr(),
  email_reminder: z.boolean(),
  notes: optText(500),
});

export type ChildInput = z.input<typeof childSchema>;
export type ChildValues = z.output<typeof childSchema>;
export type FeeInput = z.input<typeof feeSchema>;
export type FeeValues = z.output<typeof feeSchema>;
export type ChildDateInput = z.input<typeof childDateSchema>;
export type ChildDateValues = z.output<typeof childDateSchema>;

export interface ChildRow {
  id: string;
  owner_id: string;
  visibility: "private" | "family" | "selected";
  shared_with: string[];
  full_name: string;
  date_of_birth: string | null;
  profile_id: string | null;
  school: string | null;
  grade: string | null;
  academic_year: string | null;
  notes: string | null;
}

export interface FeeRow {
  id: string;
  child_id: string;
  title: string;
  amount: number;
  currency: "SGD" | "INR";
  due_date: string | null;
  is_paid: boolean;
  paid_on: string | null;
  notes: string | null;
}

export interface ChildDateRow {
  id: string;
  child_id: string;
  title: string;
  event_date: string;
  email_reminder: boolean;
  notes: string | null;
}

export interface ChildDocRow {
  id: string;
  child_id: string;
  title: string;
  file_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  notes: string | null;
  created_at: string;
}

export const MAX_DOC_BYTES = 10 * 1024 * 1024;
export const ALLOWED_DOC_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
];

export function ageFrom(dob: string | null) {
  if (!dob) return null;
  const [y, m, d] = dob.split("-").map(Number) as [number, number, number];
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}
