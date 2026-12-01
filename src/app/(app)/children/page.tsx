import Link from "next/link";
import { CalendarDays, ChevronRight, GraduationCap, Receipt } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { daysUntil, formatDate, sumByCurrency, todayISO } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Avatar, EmptyState, MoneyTotals, PageHeader } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { ChildForm } from "@/features/children/forms";
import { ageFrom, type ChildRow } from "@/features/children/schema";

export const metadata = { title: "Children & Education" };

type Row = ChildRow & {
  child_fees: { amount: number; currency: "SGD" | "INR"; is_paid: boolean; due_date: string | null }[];
  child_dates: { title: string; event_date: string }[];
};

export default async function ChildrenPage() {
  const session = await requireModule("children");
  const supabase = await createClient();
  const [{ data }, members] = await Promise.all([
    supabase
      .from("children")
      .select("*, child_fees(amount, currency, is_paid, due_date), child_dates(title, event_date)")
      .order("date_of_birth", { ascending: true, nullsFirst: false }),
    getFamilyMembers(),
  ]);
  const kids = (data ?? []) as Row[];
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const today = todayISO();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Children & Education"
        icon={<GraduationCap className="h-6 w-6" />}
        actions={
          session.access.canEdit && (
            <DialogButton title="Add child" label="Add child">
              <ChildForm members={memberOpts} currentUserId={session.userId} accounts={memberOpts} />
            </DialogButton>
          )
        }
      />

      {kids.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="No children added yet"
          description="Add each child to track school, fees, important dates, documents and education savings."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {kids.map((k) => {
            const unpaid = k.child_fees.filter((f) => !f.is_paid);
            const unpaidTotals = sumByCurrency(unpaid, (f) => f.amount, (f) => f.currency);
            const next = k.child_dates
              .filter((d) => d.event_date >= today)
              .sort((a, b) => a.event_date.localeCompare(b.event_date))[0];
            const age = ageFrom(k.date_of_birth);
            return (
              <li key={k.id}>
                <Link
                  href={`/children/${k.id}`}
                  className="flex h-full flex-col rounded-2xl border border-brand-100 bg-white p-4 transition hover:border-gold-400 hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={k.full_name} className="h-11 w-11 text-sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-brand-950">{k.full_name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {[age !== null ? `${age} yrs` : null, k.grade, k.school].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-gold-600" />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {unpaid.length > 0 ? (
                      <Badge tone="red">
                        <Receipt className="h-3 w-3" /> {unpaid.length} unpaid ·{" "}
                        <MoneyTotals totals={unpaidTotals} className="inline-flex" />
                      </Badge>
                    ) : (
                      <Badge tone="green">Fees up to date</Badge>
                    )}
                    {next && (
                      <Badge tone={daysUntil(next.event_date) <= 7 ? "gold" : "slate"}>
                        <CalendarDays className="h-3 w-3" /> {next.title} · {formatDate(next.event_date)}
                      </Badge>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
