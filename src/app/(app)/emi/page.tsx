import { AlertTriangle, CalendarClock, CheckCircle2, Wallet } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import {
  currentMonthISO,
  daysUntil,
  formatDate,
  formatMoney,
  formatMonth,
  shiftMonth,
  sumByCurrency,
  todayISO,
} from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, MoneyTotals, PageHeader } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { VisibilityBadge } from "@/components/shared/share-control";
import { deleteEmiAction } from "@/features/emi/actions";
import { EmiForm } from "@/features/emi/emi-form";
import { PaymentChip } from "@/features/emi/payment-chip";
import { PushSetup } from "@/features/push/push-setup";
import { ReminderForm } from "@/features/reminders/reminder-form";
import { ReminderSection } from "@/features/reminders/reminder-section";
import { dueDateFor, isDueInMonth, remainingInstalments, type EmiRow } from "@/features/emi/schema";

export const metadata = { title: "EMI & Reminders" };

export default async function EmiPage() {
  const session = await requireModule("emi");
  const supabase = await createClient();
  const [{ data }, members, { data: daysSetting }] = await Promise.all([
    supabase
      .from("emis")
      .select("*, emi_payments(period_month, status, paid_on)")
      .order("status")
      .order("due_day"),
    getFamilyMembers(),
    supabase.from("app_settings").select("value").eq("key", "emi_reminder_days_before").maybeSingle(),
  ]);
  const reminderDays = Number(daysSetting?.value ?? 3);
  const emis = (data ?? []) as EmiRow[];
  const active = emis.filter((e) => e.status === "active");
  const closed = emis.filter((e) => e.status === "closed");

  const today = todayISO();
  const thisMonth = currentMonthISO();
  const isPaid = (e: EmiRow, month: string) =>
    e.emi_payments.some((p) => p.period_month.startsWith(month) && p.status === "paid");

  // Upcoming / overdue: this month + next month instalments that are unpaid
  const upcoming = active
    .flatMap((e) =>
      [shiftMonth(thisMonth, -1), thisMonth, shiftMonth(thisMonth, 1)]
        .filter((m) => isDueInMonth(e, m) && !isPaid(e, m))
        .map((m) => ({ emi: e, month: m, due: dueDateFor(m, e.due_day) })),
    )
    .filter((u) => daysUntil(u.due) <= 35)
    .sort((a, b) => a.due.localeCompare(b.due));

  const dueThisMonth = active.filter((e) => isDueInMonth(e, thisMonth));
  const monthlyTotals = sumByCurrency(dueThisMonth, (e) => e.amount, (e) => e.currency);
  const paidThisMonth = dueThisMonth.filter((e) => isPaid(e, thisMonth));
  const overdueCount = upcoming.filter((u) => u.due < today).length;

  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const formProps = { members: memberOpts, currentUserId: session.userId, reminderDays };
  const canAdd = session.access.canEdit;
  const historyMonths = Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonth, i - 4)); // 4 back, this, next

  function EmiCard({ e }: { e: EmiRow }) {
    const editable = canModify(session, canAdd, e.owner_id);
    const left = remainingInstalments(e, thisMonth);
    return (
      <li className="rounded-2xl border border-brand-100 bg-white p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-brand-950">{e.name}</p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
              {e.lender && <span>{e.lender}</span>}
              <span>Due on day {e.due_day}</span>
              <span>
                {formatDate(e.start_date)} → {e.end_date ? formatDate(e.end_date) : "open-ended"}
              </span>
              <VisibilityBadge visibility={e.visibility} />
              {e.status === "active" && (
                <span className={e.remind ? "text-gold-700" : "text-slate-400"} title={e.remind ? "Reminder on" : "No reminder"}>
                  {e.remind ? "🔔 Reminder on" : "🔕 No reminder"}
                </span>
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="font-semibold tabular-nums">{formatMoney(e.amount, e.currency)}</p>
            {e.status === "closed" ? (
              <Badge tone="slate">Closed</Badge>
            ) : left !== null ? (
              <p className="text-xs text-slate-500">{left} left</p>
            ) : null}
          </div>
          {editable && (
            <span className="-mr-2 flex shrink-0">
              <DialogButton title="Edit EMI" kind="edit">
                <EmiForm {...formProps} emi={e} />
              </DialogButton>
              <ConfirmButton
                action={deleteEmiAction.bind(null, e.id)}
                title={`Delete "${e.name}"?`}
                message="Its payment history will also be deleted. Tip: set the status to Closed instead to keep history."
              />
            </span>
          )}
        </div>
        {e.status === "active" && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {historyMonths
              .filter((m) => isDueInMonth(e, m))
              .map((m) => (
                <PaymentChip
                  key={m}
                  emiId={e.id}
                  period={m}
                  label={formatMonth(m + "-01").slice(0, 3)}
                  paid={isPaid(e, m)}
                  overdue={dueDateFor(m, e.due_day) < today}
                  editable={editable}
                />
              ))}
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="EMI & Reminders"
        icon={<CalendarClock className="h-6 w-6" />}
        description="Loans with due-date reminders, plus reminders for any other task."
        actions={
          canAdd && (
            <>
              <DialogButton title="New task reminder" label="Task reminder" kind="outline">
                <ReminderForm members={memberOpts} currentUserId={session.userId} />
              </DialogButton>
              <DialogButton title="Add EMI" label="Add EMI">
                <EmiForm {...formProps} />
              </DialogButton>
            </>
          )
        }
      />

      <PushSetup compact />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="EMIs this month"
          value={<MoneyTotals totals={monthlyTotals} empty={formatMoney(0, "SGD")} />}
          sub={`${dueThisMonth.length} instalment${dueThisMonth.length === 1 ? "" : "s"}`}
          icon={<Wallet className="h-5 w-5" />}
          tone="gold"
        />
        <StatCard
          label="Paid this month"
          value={`${paidThisMonth.length} / ${dueThisMonth.length}`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Overdue"
          value={overdueCount}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={overdueCount ? "red" : "brand"}
        />
      </div>

      <Card>
        <CardHeader title="Upcoming & overdue" description="Unpaid instalments in the next few weeks" />
        {upcoming.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-slate-500">Nothing due — all caught up. 🎉</p>
        ) : (
          <ul className="divide-y divide-brand-50">
            {upcoming.map((u) => {
              const d = daysUntil(u.due);
              const editable = canModify(session, canAdd, u.emi.owner_id);
              return (
                <li key={u.emi.id + u.month} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="w-24 shrink-0 text-xs">
                    <p className="font-semibold text-brand-800">{formatDate(u.due)}</p>
                    <p className={d < 0 ? "font-semibold text-red-600" : d <= 3 ? "text-gold-700" : "text-slate-500"}>
                      {d < 0 ? `${-d} days overdue` : d === 0 ? "Due today" : d === 1 ? "Tomorrow" : `in ${d} days`}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{u.emi.name}</p>
                    <p className="text-xs text-slate-500">{u.emi.lender}</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">{formatMoney(u.emi.amount, u.emi.currency)}</span>
                  <PaymentChip
                    emiId={u.emi.id}
                    period={u.month}
                    label={editable ? "Mark paid" : "Unpaid"}
                    paid={false}
                    overdue={d < 0}
                    editable={editable}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {emis.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="No EMIs yet"
          description="Add your loans and EMIs to get reminders before each due date."
        />
      ) : (
        <>
          {active.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-brand-800">Active ({active.length})</h2>
              <ul className="grid gap-3 lg:grid-cols-2">
                {active.map((e) => (
                  <EmiCard key={e.id} e={e} />
                ))}
              </ul>
            </section>
          )}
          {closed.length > 0 && (
            <Card>
              <CardHeader title={`Closed (${closed.length})`} />
              <CardBody>
                <ul className="grid gap-3 lg:grid-cols-2">
                  {closed.map((e) => (
                    <EmiCard key={e.id} e={e} />
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}
        </>
      )}

      <ReminderSection session={session} canEdit={canAdd} />

      <p className="text-xs text-slate-500">
        Tap a month on an EMI to mark it paid or unpaid. Birthdays, events and school dates are reminded automatically
        the day before.
      </p>
    </div>
  );
}
