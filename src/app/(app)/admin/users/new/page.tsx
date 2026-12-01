import { UserPlus } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { UserForm } from "@/features/admin/user-form";

export const metadata = { title: "Add family member" };

export default function NewUserPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Add family member"
        icon={<UserPlus className="h-6 w-6" />}
        backHref="/admin/users"
        description="After creating the account you can choose which modules they can use."
      />
      <Card>
        <CardBody>
          <UserForm />
        </CardBody>
      </Card>
    </div>
  );
}
