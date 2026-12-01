"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkModule } from "@/lib/auth";
import { deleteRow, NO_ACCESS, saveRow } from "@/lib/db-write";
import { idSchema, normalizeShare } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionResult } from "@/lib/utils";
import {
  itinerarySchema,
  packingSchema,
  tripExpenseSchema,
  tripSchema,
  type ItineraryInput,
  type PackingInput,
  type TripExpenseInput,
  type TripInput,
} from "./schema";

function refresh(tripId?: string) {
  revalidatePath("/trips");
  if (tripId) revalidatePath(`/trips/${tripId}`);
  revalidatePath("/calendar");
}

const guard = async () => !!(await checkModule("trips", "edit"));

export async function saveTripAction(input: TripInput): Promise<ActionResult<{ id: string }>> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = tripSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = normalizeShare(parsed.data);
  const res = await saveRow("trips", id, values);
  if (res.ok) refresh(res.data?.id);
  return res;
}

export async function deleteTripAction(id: string): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await deleteRow("trips", id);
  if (!res.ok) return res;
  refresh();
  redirect("/trips");
}

export async function saveTripExpenseAction(input: TripExpenseInput): Promise<ActionResult<{ id: string }>> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = tripExpenseSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = parsed.data;
  const res = await saveRow("trip_expenses", id, values);
  if (res.ok) refresh(values.trip_id);
  return res;
}

export async function saveItineraryAction(input: ItineraryInput): Promise<ActionResult<{ id: string }>> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = itinerarySchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { id, ...values } = parsed.data;
  const res = await saveRow("itinerary_items", id, values);
  if (res.ok) refresh(values.trip_id);
  return res;
}

export async function addPackingItemAction(input: PackingInput): Promise<ActionResult<{ id: string }>> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = packingSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the item.");
  const res = await saveRow("packing_items", null, parsed.data);
  if (res.ok) refresh(parsed.data.trip_id);
  return res;
}

export async function addPackingPresetAction(tripId: string, items: string[]): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  const parsed = z.object({ tripId: idSchema, items: z.array(z.string().trim().min(1).max(80)).max(50) }).safeParse({ tripId, items });
  if (!parsed.success) return fail("Invalid items.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("packing_items")
    .insert(parsed.data.items.map((item) => ({ trip_id: tripId, item, quantity: 1 })));
  if (error) return fail(dbError(error));
  refresh(tripId);
  return { ok: true };
}

export async function togglePackedAction(id: string, packed: boolean): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const res = await saveRow("packing_items", id, { is_packed: packed });
  return res.ok ? { ok: true } : res;
}

/** Delete a trip sub-item (expense / itinerary / packing). */
export async function deleteTripItemAction(
  kind: "expense" | "itinerary" | "packing",
  id: string,
  tripId: string,
): Promise<ActionResult> {
  if (!(await guard())) return fail(NO_ACCESS);
  if (!idSchema.safeParse(id).success) return fail("Invalid item.");
  const table = { expense: "trip_expenses", itinerary: "itinerary_items", packing: "packing_items" }[kind];
  if (!table) return fail("Invalid item.");
  const res = await deleteRow(table, id);
  if (res.ok) refresh(tripId);
  return res;
}
