import { requireUser } from "@/lib/auth";
import { RELATIONSHIP_LABELS, ROLE_LABELS } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/misc";
import { ResetPasswordForm } from "@/app/reset-password/reset-form";
import { ProfileForm } from "./profile-form";
import { PushSetup } from "@/features/push/push-setup";

export const metadata = { title: "My Profile" };

export default async function ProfilePage() {
  const { profile, modules } = await requireUser();

  return (
    <div className="space-y-5">
      <PageHeader title="My Profile" description={profile.email} />
      <PushSetup />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Details"
            action={
              <div className="flex gap-1.5">
                <Badge tone="gold">{ROLE_LABELS[profile.role]}</Badge>
                <Badge tone="slate">{RELATIONSHIP_LABELS[profile.relationship]}</Badge>
              </div>
            }
          />
          <CardBody>
            <ProfileForm fullName={profile.full_name} phone={profile.phone ?? ""} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Change password" />
          <CardBody>
            <ResetPasswordForm redirectTo="stay" />
          </CardBody>
        </Card>
      </div>
      <Card>
        <CardHeader title="My module access" description="Set by the family Admin" />
        <CardBody className="flex flex-wrap gap-2">
          {modules.length === 0 && <p className="text-sm text-slate-500">No modules yet.</p>}
          {modules.map((m) => (
            <Badge key={m.key} tone={m.canEdit ? "brand" : "slate"}>
              {m.name} · {m.canEdit ? "Edit" : "View"}
            </Badge>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
