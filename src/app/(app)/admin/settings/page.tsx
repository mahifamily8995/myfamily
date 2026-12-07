import { Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isVisibleModule } from "@/lib/modules";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { CategoryManager, ModuleToggles, ReminderSettingsForm } from "@/features/admin/settings-forms";
import type { ModuleRow } from "@/types/db";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const [{ data: modules }, { data: settings }, { data: categories }] = await Promise.all([
    supabase.from("modules").select("*").order("sort_order"),
    supabase.from("app_settings").select("key, value"),
    supabase.from("expense_categories").select("id, name, color, is_active").order("sort_order").order("name"),
  ]);
  const s = Object.fromEntries((settings ?? []).map((r) => [r.key, r.value]));

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" icon={<Settings className="h-6 w-6" />} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Modules" description="Turn a module off to hide it from everyone except Admin." />
          <CardBody className="py-1">
            <ModuleToggles modules={((modules ?? []) as ModuleRow[]).filter((m) => isVisibleModule(m.key))} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Reminders & defaults" />
          <CardBody>
            <ReminderSettingsForm
              values={{
                reminder_hour_local: Number(s.reminder_hour_local ?? 8),
                emi_reminder_days_before: Number(s.emi_reminder_days_before ?? 3),
                event_reminder_days_before: Number(s.event_reminder_days_before ?? 1),
                default_currency: (s.default_currency as "SGD" | "INR") ?? "SGD",
              }}
            />
          </CardBody>
        </Card>
      </div>
      <Card>
        <CardHeader title="Expense categories" />
        <CardBody>
          <CategoryManager categories={categories ?? []} />
        </CardBody>
      </Card>
    </div>
  );
}
