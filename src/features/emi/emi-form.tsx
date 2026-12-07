"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import { ShareField } from "@/components/shared/share-field";
import type { Member } from "@/components/shared/share-control";
import { todayISO } from "@/lib/format";
import { saveEmiAction } from "./actions";
import { emiSchema, type EmiInput, type EmiRow, type EmiValues } from "./schema";

export function EmiForm({
  emi,
  members,
  currentUserId,
  reminderDays = 3,
}: {
  emi?: EmiRow;
  members: Member[];
  currentUserId: string;
  reminderDays?: number;
}) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState, control, setValue } = useForm<EmiInput, unknown, EmiValues>({
    resolver: zodResolver(emiSchema),
    defaultValues: {
      id: emi?.id,
      name: emi?.name ?? "",
      lender: emi?.lender ?? "",
      amount: emi?.amount ?? ("" as unknown as number),
      currency: emi?.currency ?? "SGD",
      due_day: emi?.due_day ?? 1,
      start_date: emi?.start_date ?? todayISO(),
      end_date: emi?.end_date ?? "",
      status: emi?.status ?? "active",
      remind: emi?.remind ?? true,
      email_reminder: emi?.email_reminder ?? true,
      notes: emi?.notes ?? "",
      visibility: emi?.visibility ?? "family",
      shared_with: emi?.shared_with ?? [],
    },
  });
  const remind = useWatch({ control, name: "remind" });
  const e = formState.errors;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        start(async () => {
          setError(null);
          const res = await saveEmiAction(v);
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      <FormGrid>
        <Field label="Loan / EMI name" htmlFor="name" required error={e.name?.message}>
          <Input id="name" placeholder="e.g. Home loan, Car loan" {...register("name")} />
        </Field>
        <Field label="Lender" htmlFor="lender">
          <Input id="lender" placeholder="e.g. DBS, SBI, HDFC" {...register("lender")} />
        </Field>
        <Field label="Monthly amount" htmlFor="amount" required error={e.amount?.message}>
          <div className="flex gap-2">
            <Select {...register("currency")} className="w-24 shrink-0" aria-label="Currency">
              <option value="SGD">SGD</option>
              <option value="INR">INR</option>
            </Select>
            <Input id="amount" type="number" inputMode="decimal" step="0.01" min="0" {...register("amount")} />
          </div>
        </Field>
        <Field label="Due day of month" htmlFor="due_day" required error={e.due_day?.message} hint="If the month is shorter, the last day is used">
          <Select id="due_day" {...register("due_day")}>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Start date" htmlFor="start_date" required error={e.start_date?.message}>
          <Input id="start_date" type="date" {...register("start_date")} />
        </Field>
        <Field label="End date" htmlFor="end_date" error={e.end_date?.message} hint="Leave empty if open-ended">
          <Input id="end_date" type="date" {...register("end_date")} />
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" {...register("status")}>
            <option value="active">Active</option>
            <option value="closed">Closed / paid off</option>
          </Select>
        </Field>
      </FormGrid>

      <fieldset className="space-y-3 rounded-xl border border-gold-300 bg-gold-50/60 p-3">
        <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold text-brand-900">
          <Bell className="h-4 w-4 text-gold-600" /> Set up a reminder for this EMI?
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { v: true, label: "Yes, remind me" },
            { v: false, label: "No reminder" },
          ].map((o) => (
            <button
              key={String(o.v)}
              type="button"
              aria-pressed={remind === o.v}
              onClick={() => setValue("remind", o.v, { shouldDirty: true })}
              className={cn(
                "rounded-lg border px-3 py-2 text-sm",
                remind === o.v ? "border-gold-500 bg-white font-semibold text-brand-900 shadow-sm" : "border-brand-100 bg-white/60 text-slate-600",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        {remind ? (
          <>
            <p className="text-xs text-slate-600">
              A phone alert and in-app notification {reminderDays} days before the due date and again on the due day —
              until you mark that month as paid. Everyone who can see this EMI gets it.
            </p>
            <Checkbox {...register("email_reminder")} label="Also send an email" />
          </>
        ) : (
          <p className="text-xs text-slate-600">No alerts for this EMI. It still shows in the calendar and upcoming list.</p>
        )}
      </fieldset>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={emi ? "Save changes" : "Add EMI"} />
    </form>
  );
}
