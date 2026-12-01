import { PiggyBank, Target, Trophy } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import { formatMoney, sumByCurrency } from "@/lib/format";
import { StatCard } from "@/components/ui/card";
import { EmptyState, MoneyTotals, PageHeader } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { GoalCard } from "@/features/goals/goal-card";
import { GoalForm } from "@/features/goals/forms";
import { loadGoals } from "@/features/goals/queries";
import { goalProgress } from "@/features/goals/schema";

export const metadata = { title: "Future Planning" };

export default async function GoalsPage() {
  const session = await requireModule("goals");
  const supabase = await createClient();
  const [goals, members, { data: kidsRaw }] = await Promise.all([
    loadGoals(),
    getFamilyMembers(),
    supabase.from("children").select("id, full_name").order("full_name"),
  ]);
  const kids = kidsRaw ?? [];
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const canAdd = session.access.canEdit;

  const active = goals.filter((g) => g.status !== "achieved");
  const achieved = goals.filter((g) => g.status === "achieved");
  const targetTotals = sumByCurrency(active, (g) => g.target_amount, (g) => g.currency);
  const savedTotals = sumByCurrency(active, (g) => goalProgress(g).saved, (g) => g.currency);

  const card = (g: (typeof goals)[number]) => (
    <GoalCard
      key={g.id}
      goal={g}
      editable={canModify(session, canAdd, g.owner_id)}
      members={memberOpts}
      currentUserId={session.userId}
      kids={kids}
    />
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Future Planning"
        icon={<Target className="h-6 w-6" />}
        description="House, car, retirement, education — track every goal."
        actions={
          canAdd && (
            <DialogButton title="Add goal" label="Add goal">
              <GoalForm members={memberOpts} currentUserId={session.userId} kids={kids} />
            </DialogButton>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Active goals" value={active.length} icon={<Target className="h-5 w-5" />} />
        <StatCard
          label="Saved so far"
          value={<MoneyTotals totals={savedTotals} empty={formatMoney(0, "SGD")} />}
          icon={<PiggyBank className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Total targets"
          value={<MoneyTotals totals={targetTotals} empty={formatMoney(0, "SGD")} />}
          icon={<Trophy className="h-5 w-5" />}
          tone="gold"
        />
      </div>

      {goals.length === 0 ? (
        <EmptyState
          icon={<Target className="h-6 w-6" />}
          title="No goals yet"
          description="Add a goal like a house downpayment, a new car, retirement or your children's education."
        />
      ) : (
        <>
          {active.length > 0 && <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{active.map(card)}</ul>}
          {achieved.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-brand-800">Achieved 🎉</h2>
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{achieved.map(card)}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
