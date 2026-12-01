import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import type { Currency } from "@/types/db";

export function PageHeader({
  title,
  description,
  actions,
  backHref,
  icon,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  backHref?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {backHref && (
          <Link
            href={backHref}
            className="mb-1 inline-flex items-center gap-1 text-sm text-brand-600 hover:text-brand-800"
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </Link>
        )}
        <div className="flex items-center gap-2.5">
          {icon && <span className="text-gold-600">{icon}</span>}
          <h1 className="truncate text-xl font-bold text-brand-900 sm:text-2xl">{title}</h1>
        </div>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 px-6 py-10 text-center",
        className,
      )}
    >
      {icon && <div className="mb-3 rounded-full bg-gold-50 p-3 text-gold-600">{icon}</div>}
      <p className="font-medium text-brand-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Money({
  amount,
  currency,
  className,
}: {
  amount: number | string | null | undefined;
  currency: Currency;
  className?: string;
}) {
  return <span className={cn("tabular-nums", className)}>{formatMoney(amount, currency)}</span>;
}

/** Shows totals per currency, e.g. "S$1,200.00 · ₹45,000.00" */
export function MoneyTotals({
  totals,
  className,
  empty = "—",
}: {
  totals: Partial<Record<Currency, number>>;
  className?: string;
  empty?: string;
}) {
  const entries = (Object.entries(totals) as [Currency, number][]).filter(([, v]) => v !== 0);
  if (entries.length === 0) return <span className={className}>{empty}</span>;
  return (
    <span className={cn("flex flex-wrap gap-x-3 gap-y-0.5", className)}>
      {entries.map(([c, v]) => (
        <Money key={c} amount={v} currency={c} />
      ))}
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold-gradient text-xs font-bold text-brand-900",
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-brand-100", className)}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="h-full rounded-full bg-gold-gradient transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Simple responsive table wrapper: scrolls horizontally on small screens. */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full min-w-[560px] text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <th
      className={cn(
        "border-b border-brand-100 bg-brand-50/60 px-3 py-2 text-xs font-semibold tracking-wide text-brand-700 uppercase",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("border-b border-brand-50 px-3 py-2.5 align-middle", className)}>{children}</td>;
}
