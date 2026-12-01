import { Bell, Mail, Repeat } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { PushSetup } from "@/features/push/push-setup";
import { deleteReminderAction } from "@/features/reminders/actions";
import { ReminderActiveToggle } from "@/features/reminders/active-toggle";
import { ReminderForm } from "@/features/reminders/reminder-form";
import { RECURRENCE, type ReminderRow } from "@/features/reminders/schema";

export const metadata = { title: "Email & Reminders" };

export default async function RemindersPage() {
  const session = await requireModule("reminders");
  const supabase = await createClient();
  const [{ data }, members] = await Promise.all([
    supabase.from("reminders").select("*").order("is_active", { ascending: false }).order("next_run_at", { nullsFirst: false }),
    getFamilyMembers(),
  ]);
  const reminders = (data ?? []) as ReminderRow[];
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const nameOf = (id: string) => members.find((m) => m.id === id)?.full_name ?? "Former member";
  const canAdd = session.access.canEdit;

  const mine = reminders.filter((r) => r.owner_id === session.userId || session.isAdmin);
  const forMe = reminders.filter((r) => r.owner_id !== session.userId && !session.isAdmin);

  const renderList = (items: ReminderRow[]) => {
    return (
      <ul className="divide-y divide-brand-50">
        {items.map((r) => {
          const editable = canModify(session, canAdd, r.owner_id);
          return (
            <li key={r.id} className={`flex items-start gap-3 px-4 py-3 sm:px-5 ${r.is_active ? "" : "opacity-60"}`}>
              <span className="mt-0.5 rounded-full bg-gold-50 p-2 text-gold-700">
                <Bell className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-brand-950">{r.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  {r.is_active && r.next_run_at ? (
                    <span className="font-medium text-brand-700">Next: {formatDateTime(r.next_run_at)}</span>
                  ) : (
                    <span>{r.last_run_at ? `Sent ${formatDateTime(r.last_run_at)}` : "Paused"}</span>
                  )}
                  {r.recurrence !== "none" && (
                    <Badge tone="brand">
                      <Repeat className="h-3 w-3" /> {RECURRENCE[r.recurrence]}
                    </Badge>
                  )}
                  {r.send_email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" /> email
                    </span>
                  )}
                  {!r.is_active && <Badge tone="slate">Inactive</Badge>}
                </p>
                <p className="mt-1 text-xs text-slate-600">For: {r.recipient_ids.map(nameOf).join(", ")}</p>
                {r.notes && <p className="mt-1 text-xs text-slate-500">{r.notes}</p>}
              </div>
              {editable && (
                <span className="-mr-2 flex shrink-0">
                  <ReminderActiveToggle id={r.id} active={r.is_active} />
                  <DialogButton title="Edit reminder" kind="edit">
                    <ReminderForm reminder={r} members={memberOpts} currentUserId={session.userId} />
                  </DialogButton>
                  <ConfirmButton action={deleteReminderAction.bind(null, r.id)} title={`Delete "${r.title}"?`} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Email & Reminders"
        icon={<Bell className="h-6 w-6" />}
        description="Reminders arrive as an in-app notification, a phone alert and (optionally) an email."
        actions={
          canAdd && (
            <DialogButton title="New reminder" label="New reminder">
              <ReminderForm members={memberOpts} currentUserId={session.userId} />
            </DialogButton>
          )
        }
      />

      <PushSetup />

      {reminders.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No reminders yet"
          description="Create one-time or repeating reminders for yourself or any family member. EMI due dates, birthdays and school dates are reminded automatically."
        />
      ) : (
        <>
          {mine.length > 0 && (
            <Card>
              <CardHeader title={session.isAdmin ? "All reminders" : "Reminders I created"} />
              {renderList(mine)}
            </Card>
          )}
          {forMe.length > 0 && (
            <Card>
              <CardHeader title="Reminders for me" description="Created by other family members" />
              {renderList(forMe)}
            </Card>
          )}
        </>
      )}

      <div className="rounded-xl border border-brand-100 bg-white p-4 text-sm text-slate-600">
        <p className="mb-1 font-medium text-brand-900">Automatic reminders</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>EMI due dates — a few days before and on the due day (until marked paid).</li>
          <li>Calendar events & birthdays — the day before (email if “Email reminder” is ticked).</li>
          <li>Children&apos;s important dates — the day before.</li>
        </ul>
        {session.isAdmin && <p className="mt-2 text-xs">Timing can be changed in Admin → Settings.</p>}
      </div>
    </div>
  );
}
