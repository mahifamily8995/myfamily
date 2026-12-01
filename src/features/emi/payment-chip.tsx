"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { setEmiPaymentAction } from "./actions";

/** One month's paid/unpaid chip. Tapping toggles it (if allowed). */
export function PaymentChip({
  emiId,
  period,
  label,
  paid,
  overdue,
  editable,
  size = "sm",
}: {
  emiId: string;
  period: string;
  label: string;
  paid: boolean;
  overdue?: boolean;
  editable: boolean;
  size?: "sm" | "lg";
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const cls = cn(
    "inline-flex items-center justify-center gap-1 rounded-full border font-medium transition",
    size === "lg" ? "h-9 px-4 text-sm" : "h-7 min-w-[3.25rem] px-2 text-[11px]",
    paid
      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
      : overdue
        ? "border-red-300 bg-red-50 text-red-700"
        : "border-brand-200 bg-white text-slate-600",
    editable && "hover:shadow-sm",
  );

  const content = (
    <>
      {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : paid ? <Check className="h-3 w-3" /> : null}
      {label}
    </>
  );

  if (!editable) return <span className={cls}>{content}</span>;

  return (
    <button
      type="button"
      className={cls}
      disabled={pending}
      aria-pressed={paid}
      title={paid ? "Paid — tap to mark unpaid" : "Unpaid — tap to mark paid"}
      onClick={() =>
        start(async () => {
          await setEmiPaymentAction(emiId, period, paid ? "unpaid" : "paid");
          router.refresh();
        })
      }
    >
      {content}
    </button>
  );
}
