import { z } from "zod";

/**
 * Shared validation pieces for every "owned" record (owner_id / visibility /
 * shared_with). Used by both client forms and server actions.
 */
export const currencySchema = z.enum(["SGD", "INR"]);
export const visibilitySchema = z.enum(["private", "family", "selected"]);

export const shareFields = {
  visibility: visibilitySchema,
  shared_with: z.array(z.string().uuid()).default([]),
};

export const idSchema = z.string().uuid();

/** Optional text: trims, and turns "" into null. */
export const optText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

/** Required positive money amount (accepts strings from inputs). */
export const money = (msg = "Enter an amount") =>
  z.coerce.number({ message: msg }).positive(msg).max(9_999_999_999, "Amount is too large");

/** Optional money amount ("" → null). */
export const optMoney = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.number().min(0).max(9_999_999_999).nullable(),
);

export const dateStr = (msg = "Pick a date") => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, msg);

export const optDate = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid date");

/** Sharing values ready to save: selected list only kept for "selected". */
export function normalizeShare<T extends { visibility: string; shared_with?: string[] }>(v: T) {
  return { ...v, shared_with: v.visibility === "selected" ? (v.shared_with ?? []) : [] };
}

/** Can the current user change this record? (Mirrors the RLS write rule.) */
export function canModify(
  session: { isAdmin: boolean; userId: string },
  canEditModule: boolean,
  ownerId: string,
) {
  return session.isAdmin || (canEditModule && ownerId === session.userId);
}
