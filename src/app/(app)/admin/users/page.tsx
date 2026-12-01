import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RELATIONSHIP_LABELS, ROLE_LABELS } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, PageHeader } from "@/components/ui/misc";
import type { Profile } from "@/types/db";

export const metadata = { title: "Family Accounts" };

export default async function UsersPage() {
  const session = await requireAdmin();
  const supabase = await createClient();
  const [{ data: users }, { data: perms }] = await Promise.all([
    supabase.from("profiles").select("*").order("is_active", { ascending: false }).order("created_at"),
    supabase.from("module_permissions").select("user_id, can_view").eq("can_view", true),
  ]);
  const counts = new Map<string, number>();
  (perms ?? []).forEach((p) => counts.set(p.user_id, (counts.get(p.user_id) ?? 0) + 1));

  return (
    <div>
      <PageHeader
        title="Family Accounts"
        icon={<Users className="h-6 w-6" />}
        description="Create and manage logins for family members."
        actions={
          <Link href="/admin/users/new" className={buttonClass("primary")}>
            <Plus className="h-4 w-4" /> Add member
          </Link>
        }
      />
      <Card>
        <ul className="divide-y divide-brand-50">
          {((users ?? []) as Profile[]).map((u) => (
            <li key={u.id}>
              <Link
                href={`/admin/users/${u.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-brand-50/50 sm:px-5"
              >
                <Avatar name={u.full_name || u.email} className={u.is_active ? "" : "opacity-40 grayscale"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-brand-950">
                    {u.full_name || "(no name)"}
                    {u.id === session.userId && <span className="ml-1.5 text-xs text-slate-500">(you)</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500">{u.email}</p>
                </div>
                <div className="hidden text-right text-xs text-slate-500 sm:block">
                  <p>{RELATIONSHIP_LABELS[u.relationship]}</p>
                  <p>Since {formatDate(u.created_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={u.role === "admin" ? "gold" : u.role === "viewer" ? "slate" : "brand"}>
                    {ROLE_LABELS[u.role]}
                  </Badge>
                  {!u.is_active ? (
                    <Badge tone="red">Deactivated</Badge>
                  ) : u.role !== "admin" ? (
                    <span className="text-xs text-slate-500">{counts.get(u.id) ?? 0} modules</span>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <p className="mt-3 text-xs text-slate-500">
        <strong>Admin</strong>: full access. <strong>Member</strong>: modules you allow, can edit where
        permitted. <strong>Viewer</strong>: view-only (good for children).
      </p>
    </div>
  );
}
