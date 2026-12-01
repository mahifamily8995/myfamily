import "server-only";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail, type ActionResult } from "@/lib/utils";

/**
 * Insert (no id) or update (with id) a row as the logged-in user. RLS decides
 * what is allowed; an update/delete that RLS filters out affects 0 rows without
 * an error, so we check the returned rows and report it properly.
 * Not a server action itself — only called from inside checked actions.
 */
export async function saveRow(
  table: string,
  id: string | undefined | null,
  values: Record<string, unknown>,
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();
  if (id) {
    const { data, error } = await supabase.from(table).update(values).eq("id", id).select("id");
    if (error) return fail(dbError(error));
    if (!data?.length) return fail("This item was not found, or you can't edit it.");
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase.from(table).insert(values).select("id").single();
  if (error) return fail(dbError(error));
  return { ok: true, data: { id: (data as { id: string }).id } };
}

export async function deleteRow(table: string, id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).delete().eq("id", id).select("id");
  if (error) return fail(dbError(error));
  if (!data?.length) return fail("This item was not found, or you can't delete it.");
  return { ok: true };
}

export const NO_ACCESS = "You don't have edit access to this module.";
