import { notFound } from "next/navigation";
import { UserCog } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { AccessGrid } from "@/features/admin/access-grid";
import { AccountActions } from "@/features/admin/account-actions";
import { loadAccessData } from "@/features/admin/queries";
import { UserForm } from "@/features/admin/user-form";
import type { Profile } from "@/types/db";

export const metadata = { title: "Edit family member" };

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const session = await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle<Profile>();
  if (!profile) notFound();

  const access = await loadAccessData(id);
  const isSelf = id === session.userId;

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title={profile.full_name || profile.email}
        icon={<UserCog className="h-6 w-6" />}
        backHref="/admin/users"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {profile.email}
            {!profile.is_active && <Badge tone="red">Deactivated</Badge>}
          </span>
        }
      />

      {created && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {created === "invite"
            ? "Account created and invitation email sent."
            : "Account created. Share the email and initial password with them."}{" "}
          Now choose which modules they can use below.
        </div>
      )}

      <Card>
        <CardHeader title="Details" />
        <CardBody>
          <UserForm
            isSelf={isSelf}
            initial={{
              id: profile.id,
              full_name: profile.full_name,
              email: profile.email,
              relationship: profile.relationship,
              role: profile.role,
              phone: profile.phone ?? "",
            }}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Module access"
          description={
            profile.role === "admin"
              ? "Admins always have full access."
              : profile.role === "viewer"
                ? "Viewers can only view."
                : "Tap to switch None → View → Edit."
          }
        />
        <CardBody>
          <AccessGrid users={access.users} modules={access.modules} initial={access.initial} compact />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Account" description={`Created ${formatDateTime(profile.created_at)}`} />
        <CardBody>
          <AccountActions
            userId={profile.id}
            name={profile.full_name || profile.email}
            isActive={profile.is_active}
            isSelf={isSelf}
          />
        </CardBody>
      </Card>
    </div>
  );
}
