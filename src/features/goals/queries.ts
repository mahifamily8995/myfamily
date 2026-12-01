import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { GoalRow } from "./schema";

export const GOAL_SELECT =
  "*, child:children(full_name), goal_contributions(id, contribution_date, amount, notes)";

export async function loadGoals(childId?: string) {
  const supabase = await createClient();
  let q = supabase.from("goals").select(GOAL_SELECT).order("status").order("target_date", { nullsFirst: false });
  if (childId) q = q.eq("child_id", childId);
  const { data } = await q;
  return (data ?? []) as unknown as GoalRow[];
}
