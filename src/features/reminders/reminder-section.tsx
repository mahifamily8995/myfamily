import { Bell, Mail, Repeat } from "lucide-react";
import { getFamilyMembers } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DialogButton } from "@/components/shared/dialog-button";
import { deleteReminderAction } from "./actions";
import { ReminderActiveToggle } from "./active-toggle";
import { ReminderForm } from "./reminder-form";
import { RECURRENCE, type ReminderRow } from "./schema";

/**
 * "Task reminders" section, shown on the EMI & Reminders page.
 * Any one-time or repeating reminder for any family member.
 */
export async function ReminderSection({
  session,
  canEdit,
}: {
  session: { userId: string; isAdmin: boolean };
  canEdit: boolean;
}) {
  const supabase = await createClient();
  const [{ data }, members] = await Promise.all([
    supabase.from("reminders").select("*").order("is_active", { ascending: false }).order("next_run_at", { nullsFirst: false }),
    getFamilyMembers(),
  ]);
  const reminders = (data ?? []) as ReminderRow[];
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const nameOf = (id: string) => members.find((m) => m.id === id)?.full_name ?? "Former member";

  return (
    <Card id="reminders" className="scroll-mt-20">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-gold-600" /> Task reminders
          </span>
        }
        description="Pay a bill, renew a passport, call the bank… for you or anyone in the family."
        action={
          canEdit && (
            <DialogButton title="New task reminder" label="New task reminder" size="sm">
              <ReminderForm members={memberOpts} currentUserId={session.userId} />
            </DialogButton>
          )
        }
      />
      {reminders.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-slate-500">
          No task reminders yet. EMI due dates are reminded automatically (see each EMI&apos;s reminder setting).
        </p>
      ) : (
        <ul className="divide-y divide-brand-50">
          {reminders.map((r) => {
            const editable = canModify(session, canEdit, r.owner_id);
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
                    {!r.is_active && <Badge tone="slate">Paused</Badge>}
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
      )}
    </Card>
  );
}
