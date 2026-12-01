"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney } from "@/lib/format";
import type { Currency } from "@/types/db";

const BAR = "#5b34a8"; // brand-500
const HIGHLIGHT = "#d4a437"; // gold-500 (selected month)
const GRID = "#ede7f8"; // brand-100
const AXIS_TEXT = "#64748b"; // slate-500

function compact(n: number, currency: Currency) {
  const sym = currency === "SGD" ? "S$" : "₹";
  if (Math.abs(n) >= 100000 && currency === "INR") return `${sym}${(n / 100000).toFixed(1)}L`;
  if (Math.abs(n) >= 1000) return `${sym}${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return `${sym}${Math.round(n)}`;
}

function ChartTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  currency: Currency;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-brand-100 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-brand-900">{label}</p>
      <p className="mt-0.5 text-slate-700 tabular-nums">{formatMoney(payload[0]!.value, currency)}</p>
    </div>
  );
}

/** Spending by category — single-hue horizontal bars, largest first. */
export function CategoryBars({
  data,
  currency,
}: {
  data: { name: string; total: number }[];
  currency: Currency;
}) {
  const height = Math.max(160, data.length * 30 + 30);
  return (
    <div style={{ height }} role="img" aria-label="Spending by category (see table for exact values)">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }} barCategoryGap={6}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis
            type="number"
            tickFormatter={(v: number) => compact(v, currency)}
            tick={{ fontSize: 11, fill: AXIS_TEXT }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={118}
            tick={{ fontSize: 11, fill: "#1f1633" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip cursor={{ fill: "#f7f4fc" }} content={<ChartTooltip currency={currency} />} />
          <Bar dataKey="total" fill={BAR} radius={[0, 4, 4, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Monthly totals for the last 6 months — selected month in gold. */
export function TrendBars({
  data,
  currency,
}: {
  data: { label: string; total: number; selected: boolean }[];
  currency: Currency;
}) {
  return (
    <div className="h-52" role="img" aria-label="Monthly spending trend">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: AXIS_TEXT }} axisLine={false} tickLine={false} />
          <YAxis
            width={48}
            tickFormatter={(v: number) => compact(v, currency)}
            tick={{ fontSize: 11, fill: AXIS_TEXT }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip cursor={{ fill: "#f7f4fc" }} content={<ChartTooltip currency={currency} />} />
          <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={36}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.selected ? HIGHLIGHT : BAR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
