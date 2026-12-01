"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { currentMonthISO, formatMonth, shiftMonth } from "@/lib/format";

/** ‹ December 2026 › — stores the month in ?month=YYYY-MM */
export function MonthPicker({ month }: { month: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function go(m: string) {
    const p = new URLSearchParams(params.toString());
    p.set("month", m);
    router.push(`${pathname}?${p.toString()}`);
  }

  const isCurrent = month === currentMonthISO();
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-brand-100 bg-white p-1">
      <button
        type="button"
        onClick={() => go(shiftMonth(month, -1))}
        className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[8.5rem] text-center text-sm font-semibold text-brand-900">
        {formatMonth(month + "-01")}
      </span>
      <button
        type="button"
        onClick={() => go(shiftMonth(month, 1))}
        className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
      {!isCurrent && (
        <button
          type="button"
          onClick={() => go(currentMonthISO())}
          className="ml-1 rounded-lg px-2 py-1 text-xs font-medium text-gold-700 hover:bg-gold-50"
        >
          Today
        </button>
      )}
    </div>
  );
}
