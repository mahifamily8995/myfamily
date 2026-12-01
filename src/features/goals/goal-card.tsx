import { CalendarDays, Trash2 } from "lucide-react";
import { daysUntil, formatDate, formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ProgressBar } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { VisibilityBadge } from "@/components/shared/share-control";
import type { Member } from "@/components/shared/share-control";
import { deleteContributionAction, deleteGoalAction } from "./actions";
import { ContributionForm, GoalForm } from "./forms";
import { GOAL_TYPES, goalProgress, type GoalRow } from "./schema";

export function GoalCard({
  goal,
  editable,
  members,
  currentUserId,
  kids,
}: {
  goal: GoalRow;
  editable: boolean;
  members: Member[];
  currentUserId: string;
  kids: { id: string; full_name: string }[];
}) {
  const { saved, remaining, pct } = goalProgress(goal);
  const monthsLeft = goal.target_date ? Math.max(0, Math.round(daysUntil(goal.target_date) / 30.44)) : null;
  const perMonth = monthsLeft && monthsLeft > 0 && remaining > 0 ? remaining / monthsLeft : null;
  const recent = [...goal.goal_contributions]
    .sort((a, b) => b.contribution_date.localeCompare(a.contribution_date))
    .slice(0, 3);

  return (
    <li className="flex flex-col rounded-2xl border border-brand-100 bg-white p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-brand-950">{goal.name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">{GOAL_TYPES[goal.goal_type]}</Badge>
            {goal.child && <Badge tone="gold">{goal.child.full_name}</Badge>}
            {goal.status !== "active" && (
              <Badge tone={goal.status === "achieved" ? "green" : "slate"}>
                {goal.status === "achieved" ? "Achieved" : "Paused"}
              </Badge>
            )}
            <VisibilityBadge visibility={goal.visibility} />
          </div>
        </div>
        {editable && (
          <span className="-mr-2 flex shrink-0">
            <DialogButton title="Edit goal" kind="edit">
              <GoalForm goal={goal} members={members} currentUserId={currentUserId} kids={kids} />
            </DialogButton>
            <ConfirmButton action={deleteGoalAction.bind(null, goal.id)} title={`Delete "${goal.name}"?`} />
          </span>
        )}
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold tabular-nums">{formatMoney(saved, goal.currency)}</span>
          <span className="text-xs text-slate-500 tabular-nums">of {formatMoney(goal.target_amount, goal.currency)}</span>
        </div>
        <ProgressBar value={pct} />
        <p className="mt-1 text-xs text-slate-500">{Math.min(100, pct).toFixed(0)}% reached</p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-brand-50/70 px-2.5 py-2">
          <p className="text-slate-500">Still needed</p>
          <p className="font-semibold tabular-nums">{formatMoney(remaining, goal.currency)}</p>
        </div>
        <div className="rounded-lg bg-gold-50/80 px-2.5 py-2">
          <p className="text-slate-500">{perMonth ? "Save per month" : "Target date"}</p>
          <p className="font-semibold tabular-nums">
            {perMonth ? formatMoney(perMonth, goal.currency) : goal.target_date ? formatDate(goal.target_date) : "—"}
          </p>
        </div>
      </div>
      {goal.target_date && perMonth && (
        <p className="mt-2 flex items-center gap-1 text-xs text-slate-500">
          <CalendarDays className="h-3.5 w-3.5" /> {formatDate(goal.target_date)} · {monthsLeft} months left
        </p>
      )}

      {recent.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-brand-50 pt-2">
          {recent.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">{formatDate(c.contribution_date)}</span>
              <span className="min-w-0 flex-1 truncate text-slate-600">{c.notes}</span>
              <span className={c.amount < 0 ? "text-red-700 tabular-nums" : "text-emerald-700 tabular-nums"}>
                {c.amount > 0 ? "+" : ""}
                {formatMoney(c.amount, goal.currency)}
              </span>
              {editable && (
                <ConfirmButton
                  action={deleteContributionAction.bind(null, c.id)}
                  title="Remove this entry?"
                  className="h-6 w-6 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
      )}

      {editable && goal.status === "active" && (
        <div className="mt-3">
          <DialogButton title={`Add money · ${goal.name}`} label="Add / withdraw" kind="outline" size="sm" modalSize="sm">
            <ContributionForm goalId={goal.id} currency={goal.currency} />
          </DialogButton>
        </div>
      )}
    </li>
  );
}
