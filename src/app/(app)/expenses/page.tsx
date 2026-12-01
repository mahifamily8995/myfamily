import { Receipt, TrendingDown, Wallet } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import {
  formatDate,
  formatMoney,
  formatMonth,
  monthRange,
  parseMonth,
  shiftMonth,
  sumByCurrency,
} from "@/lib/format";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { EmptyState, MoneyTotals, PageHeader } from "@/components/ui/misc";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { DialogButton } from "@/components/shared/dialog-button";
import { MonthPicker } from "@/components/shared/month-picker";
import { QuerySelect } from "@/components/shared/query-select";
import { VisibilityBadge } from "@/components/shared/share-control";
import { CategoryBars, TrendBars } from "@/features/expenses/charts";
import { ExpenseForm } from "@/features/expenses/expense-form";
import { deleteExpenseAction } from "@/features/expenses/actions";
import { PAYMENT_METHODS, type ExpenseRow } from "@/features/expenses/schema";
import type { Currency } from "@/types/db";

export const metadata = { title: "Expenses" };

const SELECT =
  "id, owner_id, visibility, shared_with, expense_date, amount, currency, category_id, paid_by, payment_method, description, notes, " +
  "category:expense_categories(name, color), payer:profiles!expenses_paid_by_fkey(full_name)";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; cat?: string; cur?: string; who?: string }>;
}) {
  const sp = await searchParams;
  const session = await requireModule("expenses");
  const month = parseMonth(sp.month);
  const { from, to } = monthRange(month);
  const trendFrom = monthRange(shiftMonth(month, -5)).from;

  const supabase = await createClient();
  const [{ data: rows }, { data: trendRows }, { data: categories }, members] = await Promise.all([
    supabase
      .from("expenses")
      .select(SELECT)
      .gte("expense_date", from)
      .lte("expense_date", to)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("expenses").select("amount, currency, expense_date").gte("expense_date", trendFrom).lte("expense_date", to),
    supabase.from("expense_categories").select("id, name, color, is_active").order("sort_order").order("name"),
    getFamilyMembers(),
  ]);

  const all = (rows ?? []) as unknown as ExpenseRow[];
  const expenses = all.filter(
    (e) =>
      (!sp.cat || (sp.cat === "none" ? !e.category_id : e.category_id === sp.cat)) &&
      (!sp.who || e.paid_by === sp.who),
  );
  const totals = sumByCurrency(expenses, (e) => e.amount, (e) => e.currency);

  // Currency used for the charts: ?cur, else whichever has the most entries
  const curCounts = expenses.reduce<Record<string, number>>((a, e) => ((a[e.currency] = (a[e.currency] ?? 0) + 1), a), {});
  const chartCur: Currency =
    sp.cur === "INR" || sp.cur === "SGD" ? sp.cur : (curCounts.INR ?? 0) > (curCounts.SGD ?? 0) ? "INR" : "SGD";

  // By category (chart currency only)
  const byCat = new Map<string, { name: string; color: string; total: number; count: number }>();
  for (const e of expenses.filter((x) => x.currency === chartCur)) {
    const key = e.category_id ?? "none";
    const cur = byCat.get(key) ?? { name: e.category?.name ?? "Uncategorised", color: e.category?.color ?? "#94a3b8", total: 0, count: 0 };
    cur.total += Number(e.amount);
    cur.count += 1;
    byCat.set(key, cur);
  }
  const catRows = [...byCat.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.total - a.total);
  const catTotal = catRows.reduce((s, r) => s + r.total, 0);

  // 6-month trend (chart currency)
  const trend = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(month, i - 5);
    const total = (trendRows ?? [])
      .filter((r) => r.currency === chartCur && String(r.expense_date).startsWith(m))
      .reduce((s, r) => s + Number(r.amount), 0);
    return { label: formatMonth(m + "-01").slice(0, 3), total, selected: m === month };
  });
  const prevTotal = trend[4]?.total ?? 0;
  const thisTotal = trend[5]?.total ?? 0;
  const change = prevTotal > 0 ? ((thisTotal - prevTotal) / prevTotal) * 100 : null;

  const activeCats = (categories ?? []).filter((c) => c.is_active);
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const canAdd = session.access.canEdit;
  const formProps = {
    categories: activeCats,
    members: memberOpts,
    currentUserId: session.userId,
  };

  // Group list by date
  const byDate = new Map<string, ExpenseRow[]>();
  for (const e of expenses) byDate.set(e.expense_date, [...(byDate.get(e.expense_date) ?? []), e]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expense Tracking"
        icon={<Receipt className="h-6 w-6" />}
        actions={
          canAdd && (
            <DialogButton title="Add expense" label="Add expense">
              <ExpenseForm {...formProps} />
            </DialogButton>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <MonthPicker month={month} />
        <QuerySelect
          param="cat"
          value={sp.cat ?? ""}
          allLabel="All categories"
          ariaLabel="Filter by category"
          options={[...(categories ?? []).map((c) => ({ value: c.id, label: c.name })), { value: "none", label: "Uncategorised" }]}
        />
        <QuerySelect
          param="who"
          value={sp.who ?? ""}
          allLabel="Paid by anyone"
          ariaLabel="Filter by who paid"
          options={members.map((m) => ({ value: m.id, label: m.full_name }))}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label={`Total · ${formatMonth(month + "-01")}`}
          value={<MoneyTotals totals={totals} empty={formatMoney(0, "SGD")} />}
          icon={<Wallet className="h-5 w-5" />}
          tone="gold"
        />
        <StatCard label="Entries" value={expenses.length} icon={<Receipt className="h-5 w-5" />} />
        <StatCard
          label={`vs last month (${chartCur})`}
          value={change === null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(0)}%`}
          sub={`${formatMoney(prevTotal, chartCur)} last month`}
          icon={<TrendingDown className="h-5 w-5" />}
          tone={change !== null && change > 0 ? "red" : "green"}
        />
      </div>

      {expenses.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader
              title={`By category (${chartCur})`}
              action={
                Object.keys(totals).length > 1 && (
                  <QuerySelect
                    param="cur"
                    value={chartCur}
                    ariaLabel="Chart currency"
                    className="min-w-0"
                    options={[
                      { value: "SGD", label: "SGD" },
                      { value: "INR", label: "INR" },
                    ]}
                  />
                )
              }
            />
            <CardBody>
              {catRows.length ? (
                <CategoryBars data={catRows.map((r) => ({ name: r.name, total: r.total }))} currency={chartCur} />
              ) : (
                <p className="text-sm text-slate-500">No {chartCur} expenses this month.</p>
              )}
            </CardBody>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title={`Last 6 months (${chartCur})`} />
            <CardBody>
              <TrendBars data={trend} currency={chartCur} />
            </CardBody>
          </Card>
        </div>
      )}

      {catRows.length > 0 && (
        <Card>
          <CardHeader title={`Monthly totals by category (${chartCur})`} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody>
                {catRows.map((r) => (
                  <tr key={r.id} className="border-b border-brand-50 last:border-0">
                    <td className="px-4 py-2 sm:px-5">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} aria-hidden />
                        {r.name}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right text-xs text-slate-500">{r.count}×</td>
                    <td className="w-20 px-2 py-2 text-right text-xs text-slate-500 tabular-nums">
                      {catTotal ? ((r.total / catTotal) * 100).toFixed(0) : 0}%
                    </td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums sm:px-5">{formatMoney(r.total, chartCur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Expenses" description={`${formatDate(from)} – ${formatDate(to)}`} />
        {expenses.length === 0 ? (
          <CardBody>
            <EmptyState
              icon={<Receipt className="h-6 w-6" />}
              title="No expenses for this month"
              description={canAdd ? "Add your first expense to start tracking." : undefined}
            />
          </CardBody>
        ) : (
          <div>
            {[...byDate.entries()].map(([date, items]) => (
              <section key={date}>
                <h3 className="sticky top-14 z-10 bg-brand-50/90 px-4 py-1.5 text-xs font-semibold text-brand-700 backdrop-blur sm:px-5 lg:top-16">
                  {formatDate(date)}
                </h3>
                <ul className="divide-y divide-brand-50">
                  {items.map((e) => {
                    const editable = canModify(session, session.access.canEdit, e.owner_id);
                    return (
                      <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                        <span
                          className="h-8 w-1.5 shrink-0 rounded-full"
                          style={{ background: e.category?.color ?? "#cbd5e1" }}
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-brand-950">
                            {e.description || e.category?.name || "Expense"}
                          </p>
                          <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                            <span>{e.category?.name ?? "Uncategorised"}</span>
                            {e.payer && <span>· {e.payer.full_name}</span>}
                            {e.payment_method && (
                              <span>· {PAYMENT_METHODS[e.payment_method as keyof typeof PAYMENT_METHODS]}</span>
                            )}
                            <VisibilityBadge visibility={e.visibility} />
                          </p>
                          {e.notes && <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{e.notes}</p>}
                        </div>
                        <span className="text-sm font-semibold text-brand-950 tabular-nums">
                          {formatMoney(e.amount, e.currency)}
                        </span>
                        {editable && (
                          <span className="flex shrink-0">
                            <DialogButton title="Edit expense" kind="edit">
                              <ExpenseForm {...formProps} expense={e} />
                            </DialogButton>
                            <ConfirmButton
                              action={deleteExpenseAction.bind(null, e.id)}
                              title="Delete this expense?"
                              message={`${formatMoney(e.amount, e.currency)} on ${formatDate(e.expense_date)} will be removed.`}
                            />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
