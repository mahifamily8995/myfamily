import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Result shape returned by every server action. */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export function fail(error: string, fieldErrors?: Record<string, string[] | undefined>) {
  return { ok: false as const, error, fieldErrors };
}

/** Turn a Supabase/Postgres error into a friendly message. */
export function dbError(err: { message?: string; code?: string } | null | undefined): string {
  if (!err) return "Something went wrong.";
  if (err.code === "42501" || /row-level security/i.test(err.message ?? "")) {
    return "You don't have permission to do that.";
  }
  if (err.code === "23505") return "That record already exists.";
  if (err.code === "23503") return "This item is linked to other records.";
  if (err.code === "23514") return "Some values are not valid.";
  return err.message ?? "Something went wrong.";
}

export const RELATIONSHIP_LABELS: Record<string, string> = {
  self: "Self",
  husband: "Husband",
  wife: "Wife",
  son: "Son",
  daughter: "Daughter",
  father: "Father",
  mother: "Mother",
  other: "Other",
};

export const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("") || "?"
  );
}
