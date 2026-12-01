import { ArrowDownCircle, ArrowUpCircle, Landmark, PiggyBank, Wallet } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, MoneyTotals, PageHeader } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { MonthPicker } from "@/components/shared/month-picker";
import { VisibilityBadge } from "@/components/shared/share-control";
import { deleteAccountAction, deleteIncomeAction } from "@/features/finance/actions";
import { AccountForm, IncomeForm } from "@/features/finance/forms";
import {
  ACCOUNT_TYPES,
  INCOME_CATEGORIES,
  type AccountRow,
  type IncomeRow,
} from "@/features/finance/schema";
import type { Currency } from "@/types/db";

export const metadata = { title: "Personal Finance" };

type Totals = Partial<Record<Currency, number>>;

function subtract(a: Totals, b: Totals): Totals {
  const out: Totals = {};
  for (const c of ["SGD", "INR"] as Currency[]) {
    if (a[c] !== undefined || b[c] !== undefined) out[c] = (a[c] ?? 0) - (b[c] ?? 0);
  }
  return out;
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const session = await requireModule("finance");
  const month = parseMonth(sp.month);
  const { from, to } = monthRange(month);
  const historyFrom = monthRange(shiftMonth(month, -5)).from;
  const hasExpenses = session.modules.some((m) => m.key === "expenses");

  const supabase = await createClient();
  const [{ data: accountsRaw }, { data: incomeRaw }, { data: expenseRaw }, members] = await Promise.all([
    supabase.from("fin_accounts").select("*").order("account_type").order("name"),
    supabase
      .from("fin_income")
      .select("*, receiver:profiles!fin_income_received_by_fkey(full_name)")
      .gte("income_date", historyFrom)
      .lte("income_date", to)
      .order("income_date", { ascending: false }),
    hasExpenses
      ? supabase.from("expenses").select("amount, currency, expense_date").gte("expense_date", historyFrom).lte("expense_date", to)
      : Promise.resolve({ data: [] as { amount: number; currency: Currency; expense_date: string }[] }),
    getFamilyMembers(),
  ]);

  const accounts = (accountsRaw ?? []) as AccountRow[];
  const allIncome = (incomeRaw ?? []) as unknown as IncomeRow[];
  const expenses = (expenseRaw ?? []) as { amount: number; currency: Currency; expense_date: string }[];

  const monthIncome = allIncome.filter((i) => i.income_date >= from && i.income_date <= to);
  const incomeTotals = sumByCurrency(monthIncome, (i) => i.amount, (i) => i.currency);
  const expenseTotals = sumByCurrency(
    expenses.filter((e) => e.expense_date >= from && e.expense_date <= to),
    (e) => e.amount,
    (e) => e.currency,
  );
  const netTotals = subtract(incomeTotals, expenseTotals);
  const balanceTotals = sumByCurrency(accounts, (a) => a.balance, (a) => a.currency);

  const history = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(month, -i);
    const inc = sumByCurrency(allIncome.filter((x) => x.income_date.startsWith(m)), (x) => x.amount, (x) => x.currency);
    const exp = sumByCurrency(expenses.filter((x) => String(x.expense_date).startsWith(m)), (x) => x.amount, (x) => x.currency);
    return { month: m, inc, exp, net: subtract(inc, exp) };
  });

  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const formProps = { members: memberOpts, currentUserId: session.userId };
  const canAdd = session.access.canEdit;

  const grouped = Object.keys(ACCOUNT_TYPES)
    .map((t) => ({ type: t as keyof typeof ACCOUNT_TYPES, items: accounts.filter((a) => a.account_type === t) }))
    .filter((g) => g.items.length);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Personal Finance"
        icon={<Wallet className="h-6 w-6" />}
        actions={
          canAdd && (
            <>
              <DialogButton title="Add income" label="Income" kind="outline">
                <IncomeForm {...formProps} />
              </DialogButton>
              <DialogButton title="Add account" label="Account">
                <AccountForm {...formProps} />
              </DialogButton>
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total balances"
          value={<MoneyTotals totals={balanceTotals} empty={formatMoney(0, "SGD")} />}
          icon={<Landmark className="h-5 w-5" />}
          tone="gold"
        />
        <StatCard
          label={`Income · ${formatMonth(month + "-01")}`}
          value={<MoneyTotals totals={incomeTotals} empty={formatMoney(0, "SGD")} />}
          icon={<ArrowDownCircle className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Expenses"
          value={hasExpenses ? <MoneyTotals totals={expenseTotals} empty={formatMoney(0, "SGD")} /> : "—"}
          sub={hasExpenses ? undefined : "No access to Expenses"}
          icon={<ArrowUpCircle className="h-5 w-5" />}
          tone="red"
        />
        <StatCard
          label="Saved this month"
          value={<MoneyTotals totals={netTotals} empty={formatMoney(0, "SGD")} />}
          icon={<PiggyBank className="h-5 w-5" />}
        />
      </div>

      {/* Accounts */}
      <Card>
        <CardHeader title="Bank & investment overview" description="Balances as last updated" />
        {accounts.length === 0 ? (
          <CardBody>
            <EmptyState
              icon={<Landmark className="h-6 w-6" />}
              title="No accounts yet"
              description="Add bank accounts, savings, FDs, investments and CPF/PF to see your overall position."
            />
          </CardBody>
        ) : (
          <div className="divide-y divide-brand-50">
            {grouped.map((g) => (
              <section key={g.type} className="px-4 py-3 sm:px-5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-wide text-brand-700 uppercase">{ACCOUNT_TYPES[g.type]}</h3>
                  <MoneyTotals
                    className="text-xs font-semibold text-slate-600"
                    totals={sumByCurrency(g.items, (a) => a.balance, (a) => a.currency)}
                  />
                </div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {g.items.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-xl border border-brand-100 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-brand-950">
                          {a.name}
                          {a.account_ref && <span className="ml-1 text-xs text-slate-500">·{a.account_ref}</span>}
                        </p>
                        <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          {a.institution && <span>{a.institution}</span>}
                          <span>as of {formatDate(a.as_of_date)}</span>
                          <VisibilityBadge visibility={a.visibility} />
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{formatMoney(a.balance, a.currency)}</span>
                      {canModify(session, canAdd, a.owner_id) && (
                        <span className="flex shrink-0">
                          <DialogButton title="Edit account" kind="edit">
                            <AccountForm {...formProps} account={a} />
                          </DialogButton>
                          <ConfirmButton action={deleteAccountAction.bind(null, a.id)} title={`Delete "${a.name}"?`} />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Income this month */}
        <Card>
          <CardHeader
            title="Income"
            action={<MonthPicker month={month} />}
            className="flex-col sm:flex-row"
          />
          {monthIncome.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No income recorded for this month.</p>
          ) : (
            <ul className="divide-y divide-brand-50">
              {monthIncome.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{i.source}</p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span>{formatDate(i.income_date)}</span>
                      <Badge tone="green">{INCOME_CATEGORIES[i.category]}</Badge>
                      {i.receiver && <span>{i.receiver.full_name}</span>}
                      <VisibilityBadge visibility={i.visibility} />
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-emerald-700 tabular-nums">
                    +{formatMoney(i.amount, i.currency)}
                  </span>
                  {canModify(session, canAdd, i.owner_id) && (
                    <span className="flex shrink-0">
                      <DialogButton title="Edit income" kind="edit">
                        <IncomeForm {...formProps} income={i} />
                      </DialogButton>
                      <ConfirmButton action={deleteIncomeAction.bind(null, i.id)} title="Delete this income entry?" />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Monthly summary */}
        <Card>
          <CardHeader title="Monthly summary" description="Income − expenses = saved" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="text-left text-xs text-brand-700 uppercase">
                  <th className="px-4 py-2 font-semibold sm:px-5">Month</th>
                  <th className="px-2 py-2 text-right font-semibold">Income</th>
                  <th className="px-2 py-2 text-right font-semibold">Expenses</th>
                  <th className="px-4 py-2 text-right font-semibold sm:px-5">Saved</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.month} className={h.month === month ? "bg-gold-50/70" : "border-t border-brand-50"}>
                    <td className="px-4 py-2 font-medium sm:px-5">{formatMonth(h.month + "-01")}</td>
                    <td className="px-2 py-2 text-right text-emerald-700">
                      <MoneyTotals totals={h.inc} className="justify-end" />
                    </td>
                    <td className="px-2 py-2 text-right text-red-700">
                      <MoneyTotals totals={h.exp} className="justify-end" />
                    </td>
                    <td className="px-4 py-2 text-right font-semibold sm:px-5">
                      <MoneyTotals totals={h.net} className="justify-end" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!hasExpenses && (
            <p className="px-5 py-3 text-xs text-slate-500">Expenses are hidden because you don&apos;t have access to the Expenses module.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
