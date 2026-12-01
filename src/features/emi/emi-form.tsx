"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import { ShareField } from "@/components/shared/share-field";
import type { Member } from "@/components/shared/share-control";
import { todayISO } from "@/lib/format";
import { saveEmiAction } from "./actions";
import { emiSchema, type EmiInput, type EmiRow, type EmiValues } from "./schema";

export function EmiForm({ emi, members, currentUserId }: { emi?: EmiRow; members: Member[]; currentUserId: string }) {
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
      email_reminder: emi?.email_reminder ?? true,
      notes: emi?.notes ?? "",
      visibility: emi?.visibility ?? "family",
      shared_with: emi?.shared_with ?? [],
    },
  });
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
        <div className="flex items-end pb-2">
          <Checkbox {...register("email_reminder")} label="Email me before it's due" />
        </div>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={emi ? "Save changes" : "Add EMI"} />
    </form>
  );
}
