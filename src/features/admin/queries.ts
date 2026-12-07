import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isVisibleModule } from "@/lib/modules";
import type { ModuleKey, ModuleRow, Profile } from "@/types/db";
import type { AccessModule, AccessUser, Level } from "./access-grid";

export async function loadAccessData(userId?: string) {
  const supabase = await createClient();
  let usersQ = supabase.from("profiles").select("*").order("created_at");
  let permsQ = supabase.from("module_permissions").select("user_id, module_key, can_view, can_edit");
  if (userId) {
    usersQ = usersQ.eq("id", userId);
    permsQ = permsQ.eq("user_id", userId);
  }
  const [{ data: users }, { data: modules }, { data: perms }] = await Promise.all([
    usersQ,
    supabase.from("modules").select("*").order("sort_order"),
    permsQ,
  ]);

  const initial: Record<string, Partial<Record<ModuleKey, Level>>> = {};
  for (const p of perms ?? []) {
    initial[p.user_id] ??= {};
    initial[p.user_id]![p.module_key as ModuleKey] = p.can_edit ? "edit" : p.can_view ? "view" : "none";
  }

  return {
    users: ((users ?? []) as Profile[]).map<AccessUser>((u) => ({
      id: u.id,
      name: u.full_name || u.email,
      role: u.role,
      is_active: u.is_active,
    })),
    modules: ((modules ?? []) as ModuleRow[])
      .filter((m) => isVisibleModule(m.key))
      .map<AccessModule>((m) => ({ key: m.key, name: m.name })),
    initial,
  };
}
