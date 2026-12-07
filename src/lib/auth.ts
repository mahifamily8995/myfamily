import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isVisibleModule } from "@/lib/modules";
import type { ModuleKey, ModuleRow, Profile } from "@/types/db";

export interface ModuleAccess {
  key: ModuleKey;
  name: string;
  description: string | null;
  canView: boolean;
  canEdit: boolean;
}

export interface Session {
  userId: string;
  profile: Profile;
  isAdmin: boolean;
  modules: ModuleAccess[];
}

/**
 * Loads the logged-in user, their profile and module access once per request.
 * The database enforces the same rules again through RLS — this is only for
 * deciding what to show and for early, friendly redirects.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  if (!profile) return null;

  const isAdmin = profile.role === "admin" && profile.is_active;

  const [{ data: modules }, { data: perms }] = await Promise.all([
    supabase.from("modules").select("*").order("sort_order").returns<ModuleRow[]>(),
    supabase
      .from("module_permissions")
      .select("module_key, can_view, can_edit")
      .eq("user_id", user.id)
      .returns<{ module_key: ModuleKey; can_view: boolean; can_edit: boolean }[]>(),
  ]);

  const access: ModuleAccess[] = (modules ?? [])
    .filter((m) => isVisibleModule(m.key))
    .map((m) => {
      if (isAdmin) {
        return { key: m.key, name: m.name, description: m.description, canView: true, canEdit: true };
      }
      const p = perms?.find((x) => x.module_key === m.key);
      const canView = m.is_enabled && !!p?.can_view;
      const canEdit = canView && !!p?.can_edit && profile.role !== "viewer";
      return { key: m.key, name: m.name, description: m.description, canView, canEdit };
    })
    .filter((m) => m.canView);

  return { userId: user.id, profile, isAdmin, modules: access };
});

/** Any logged-in, active user. */
export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.profile.is_active) redirect("/auth/signout?reason=inactive");
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await requireUser();
  if (!session.isAdmin) redirect("/?denied=admin");
  return session;
}

/** Page guard: user must be able to view (or edit) a module. */
export async function requireModule(
  key: ModuleKey,
  mode: "view" | "edit" = "view",
): Promise<Session & { access: ModuleAccess }> {
  const session = await requireUser();
  const access = session.modules.find((m) => m.key === key);
  if (!access || (mode === "edit" && !access.canEdit)) redirect(`/?denied=${key}`);
  return { ...session, access };
}

/**
 * Action guard: same as requireModule but returns null instead of redirecting,
 * so server actions can reply with a friendly error.
 */
export async function checkModule(key: ModuleKey, mode: "view" | "edit" = "edit") {
  const session = await getSession();
  if (!session || !session.profile.is_active) return null;
  const access = session.modules.find((m) => m.key === key);
  if (!access || (mode === "edit" && !access.canEdit)) return null;
  return { ...session, access };
}

export async function checkAdmin() {
  const session = await getSession();
  if (!session?.isAdmin) return null;
  return session;
}

/** Active family members (for "paid by", sharing pickers, etc.). */
export const getFamilyMembers = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, relationship, role, is_active")
    .eq("is_active", true)
    .order("full_name")
    .returns<Pick<Profile, "id" | "full_name" | "relationship" | "role" | "is_active">[]>();
  return data ?? [];
});
