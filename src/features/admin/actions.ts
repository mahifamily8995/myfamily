"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/safe-next";
import { dbError, fail, type ActionResult } from "@/lib/utils";
import { MODULE_KEYS } from "@/lib/modules";

const NOT_ADMIN = "Only the Admin can do this.";

const roleEnum = z.enum(["admin", "member", "viewer"]);
const relEnum = z.enum(["self", "husband", "wife", "son", "daughter", "father", "mother", "other"]);

// ---------------------------------------------------------------------------
// Create a family account
// ---------------------------------------------------------------------------
const createSchema = z
  .object({
    full_name: z.string().trim().min(1, "Name is required").max(100),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    relationship: relEnum,
    role: roleEnum,
    phone: z.string().trim().max(30).optional(),
    method: z.enum(["password", "invite"]),
    password: z.string().optional(),
  })
  .refine((v) => v.method === "invite" || (v.password?.length ?? 0) >= 8, {
    message: "Initial password must be at least 8 characters",
    path: ["password"],
  });

export type CreateUserInput = z.input<typeof createSchema>;

export async function createUserAction(input: CreateUserInput): Promise<ActionResult<{ id: string }>> {
  if (!(await checkAdmin())) return fail(NOT_ADMIN);
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid input", z.flattenError(parsed.error).fieldErrors);
  const v = parsed.data;

  const admin = createAdminClient();
  let userId: string | undefined;

  if (v.method === "password") {
    const { data, error } = await admin.auth.admin.createUser({
      email: v.email,
      password: v.password,
      email_confirm: true,
      user_metadata: { full_name: v.full_name, relationship: v.relationship },
      app_metadata: { role: v.role },
    });
    if (error) return fail(/already/i.test(error.message) ? "An account with this email already exists." : error.message);
    userId = data.user?.id;
  } else {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(v.email, {
      data: { full_name: v.full_name, relationship: v.relationship },
      redirectTo: `${siteUrl()}/auth/callback?next=/reset-password`,
    });
    if (error) return fail(/already/i.test(error.message) ? "An account with this email already exists." : error.message);
    userId = data.user?.id;
    if (userId) await admin.auth.admin.updateUserById(userId, { app_metadata: { role: v.role } });
  }
  if (!userId) return fail("Could not create the account.");

  // Make sure the profile has the right details (the trigger created it).
  const { error: pErr } = await admin
    .from("profiles")
    .update({ full_name: v.full_name, relationship: v.relationship, role: v.role, phone: v.phone || null, is_active: true })
    .eq("id", userId);
  if (pErr) return fail(dbError(pErr));

  revalidatePath("/admin", "layout");
  return {
    ok: true,
    data: { id: userId },
    message: v.method === "invite" ? "Invitation email sent." : "Account created.",
  };
}

// ---------------------------------------------------------------------------
// Edit details
// ---------------------------------------------------------------------------
const updateSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().trim().min(1, "Name is required").max(100),
  relationship: relEnum,
  role: roleEnum,
  phone: z.string().trim().max(30).optional(),
});

export async function updateUserAction(input: z.input<typeof updateSchema>): Promise<ActionResult> {
  const session = await checkAdmin();
  if (!session) return fail(NOT_ADMIN);
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid input");
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: v.full_name, relationship: v.relationship, role: v.role, phone: v.phone || null })
    .eq("id", v.id);
  if (error) return fail(error.message.includes("at least one active Admin") ? error.message : dbError(error));

  // Keep app_metadata in sync (informational).
  await createAdminClient().auth.admin.updateUserById(v.id, { app_metadata: { role: v.role } });

  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

// ---------------------------------------------------------------------------
// Activate / deactivate
// ---------------------------------------------------------------------------
export async function setUserActiveAction(id: string, active: boolean): Promise<ActionResult> {
  const session = await checkAdmin();
  if (!session) return fail(NOT_ADMIN);
  if (!z.string().uuid().safeParse(id).success) return fail("Invalid user.");
  if (id === session.userId && !active) return fail("You can't deactivate your own account.");

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", id);
  if (error) return fail(error.message.includes("at least one active Admin") ? error.message : dbError(error));

  // Block / unblock sign-in at the auth level too.
  const { error: banErr } = await createAdminClient().auth.admin.updateUserById(id, {
    ban_duration: active ? "none" : "876000h", // ~100 years
  });
  if (banErr) return fail(banErr.message);

  revalidatePath("/admin", "layout");
  return { ok: true, message: active ? "Account re-activated." : "Account deactivated." };
}

// ---------------------------------------------------------------------------
// Reset password (set directly, or email a reset link)
// ---------------------------------------------------------------------------
const pwSchema = z.object({
  id: z.string().uuid(),
  mode: z.enum(["set", "email"]),
  password: z.string().optional(),
});

export async function resetPasswordAction(input: z.input<typeof pwSchema>): Promise<ActionResult> {
  if (!(await checkAdmin())) return fail(NOT_ADMIN);
  const parsed = pwSchema.safeParse(input);
  if (!parsed.success) return fail("Invalid input");
  const v = parsed.data;
  const admin = createAdminClient();

  if (v.mode === "set") {
    if (!v.password || v.password.length < 8) return fail("Password must be at least 8 characters.");
    const { error } = await admin.auth.admin.updateUserById(v.id, { password: v.password });
    if (error) return fail(error.message);
    return { ok: true, message: "Password updated. Share it with them privately." };
  }

  const { data: profile } = await admin.from("profiles").select("email").eq("id", v.id).single();
  if (!profile?.email) return fail("User not found.");
  const { error } = await admin.auth.resetPasswordForEmail(profile.email, {
    redirectTo: `${siteUrl()}/auth/callback?next=/reset-password`,
  });
  if (error) return fail(error.message);
  return { ok: true, message: `Reset link sent to ${profile.email}.` };
}

// ---------------------------------------------------------------------------
// Module access grid
// ---------------------------------------------------------------------------
const permSchema = z.array(
  z.object({
    user_id: z.string().uuid(),
    module_key: z.enum(MODULE_KEYS as [string, ...string[]]),
    level: z.enum(["none", "view", "edit"]),
  }),
);

export async function savePermissionsAction(
  rows: z.input<typeof permSchema>,
): Promise<ActionResult> {
  if (!(await checkAdmin())) return fail(NOT_ADMIN);
  const parsed = permSchema.safeParse(rows);
  if (!parsed.success) return fail("Invalid permissions data.");

  const supabase = await createClient();
  const payload = parsed.data.map((r) => ({
    user_id: r.user_id,
    module_key: r.module_key,
    can_view: r.level !== "none",
    can_edit: r.level === "edit",
  }));
  if (payload.length) {
    const { error } = await supabase
      .from("module_permissions")
      .upsert(payload, { onConflict: "user_id,module_key" });
    if (error) return fail(dbError(error));
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Access saved." };
}

// ---------------------------------------------------------------------------
// Settings: modules on/off, app settings, expense categories
// ---------------------------------------------------------------------------
export async function setModuleEnabledAction(key: string, enabled: boolean): Promise<ActionResult> {
  if (!(await checkAdmin())) return fail(NOT_ADMIN);
  const supabase = await createClient();
  const { error } = await supabase.from("modules").update({ is_enabled: enabled }).eq("key", key);
  if (error) return fail(dbError(error));
  revalidatePath("/", "layout");
  return { ok: true };
}

const settingsSchema = z.object({
  reminder_hour_local: z.coerce.number().int().min(0).max(23),
  emi_reminder_days_before: z.coerce.number().int().min(0).max(30),
  event_reminder_days_before: z.coerce.number().int().min(0).max(30),
  default_currency: z.enum(["SGD", "INR"]),
});

export async function saveSettingsAction(input: z.input<typeof settingsSchema>): Promise<ActionResult> {
  if (!(await checkAdmin())) return fail(NOT_ADMIN);
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid settings");

  const supabase = await createClient();
  const rows = Object.entries(parsed.data).map(([key, value]) => ({ key, value }));
  const { error } = await supabase.from("app_settings").upsert(rows, { onConflict: "key" });
  if (error) return fail(dbError(error));
  revalidatePath("/admin/settings");
  return { ok: true, message: "Settings saved." };
}

const categorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Name is required").max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
  is_active: z.boolean().default(true),
});

export async function saveCategoryAction(input: z.input<typeof categorySchema>): Promise<ActionResult> {
  if (!(await checkAdmin())) return fail(NOT_ADMIN);
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid category");
  const { id, ...v } = parsed.data;

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("expense_categories").update(v).eq("id", id)
    : await supabase.from("expense_categories").insert({ ...v, sort_order: 500 });
  if (error) return fail(dbError(error));
  revalidatePath("/admin/settings");
  revalidatePath("/expenses");
  return { ok: true };
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  if (!(await checkAdmin())) return fail(NOT_ADMIN);
  const supabase = await createClient();
  const { error } = await supabase.from("expense_categories").delete().eq("id", id);
  if (error) return fail(dbError(error));
  revalidatePath("/admin/settings");
  return { ok: true };
}
