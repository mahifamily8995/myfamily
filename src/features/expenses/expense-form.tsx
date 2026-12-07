"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import { ShareField } from "@/components/shared/share-field";
import type { Member } from "@/components/shared/share-control";
import { todayISO } from "@/lib/format";
import type { Currency } from "@/types/db";
import { saveExpenseAction } from "./actions";
import {
  expenseSchema,
  PAYMENT_METHODS,
  PAYMENT_METHOD_OPTIONS,
  type ExpenseInput,
  type ExpenseRow,
  type ExpenseValues,
} from "./schema";

export function ExpenseForm({
  expense,
  categories,
  members,
  currentUserId,
  defaultCurrency = "SGD",
}: {
  expense?: ExpenseRow;
  categories: { id: string; name: string }[];
  members: Member[];
  currentUserId: string;
  defaultCurrency?: Currency;
}) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const form = useForm<ExpenseInput, unknown, ExpenseValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      id: expense?.id,
      expense_date: expense?.expense_date ?? todayISO(),
      amount: expense?.amount ?? ("" as unknown as number),
      currency: expense?.currency ?? defaultCurrency,
      category_id: expense?.category_id ?? "",
      paid_by: expense?.paid_by ?? currentUserId,
      payment_method: (expense?.payment_method as ExpenseInput["payment_method"]) ?? "",
      description: expense?.description ?? "",
      notes: expense?.notes ?? "",
      visibility: expense?.visibility ?? "family",
      shared_with: expense?.shared_with ?? [],
    },
  });
  const { register, handleSubmit, formState, control, setValue } = form;
  const errors = formState.errors;

  const onSubmit = handleSubmit((values) => {
    setError(null);
    start(async () => {
      const res = await saveExpenseAction(values);
      if (res.ok) {
        close();
        router.refresh();
      } else setError(res.error);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormGrid>
        <Field label="Amount" htmlFor="amount" required error={errors.amount?.message}>
          <div className="flex gap-2">
            <Select {...register("currency")} className="w-24 shrink-0" aria-label="Currency">
              <option value="SGD">SGD</option>
              <option value="INR">INR</option>
            </Select>
            <Input
              id="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              autoFocus={!expense}
              {...register("amount")}
            />
          </div>
        </Field>
        <Field label="Date" htmlFor="expense_date" required error={errors.expense_date?.message}>
          <Input id="expense_date" type="date" {...register("expense_date")} />
        </Field>
        <Field label="Category" htmlFor="category_id">
          <Select id="category_id" {...register("category_id")}>
            <option value="">— Choose —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Paid by" htmlFor="paid_by">
          <Select id="paid_by" {...register("paid_by")}>
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Description" htmlFor="description" error={errors.description?.message}>
          <Input id="description" placeholder="e.g. NTUC weekly shop" maxLength={120} {...register("description")} />
        </Field>
        <Field label="Payment method" htmlFor="payment_method">
          <Select id="payment_method" {...register("payment_method")}>
            <option value="">—</option>
            {[...PAYMENT_METHOD_OPTIONS, ...(expense?.payment_method === "card" ? (["card"] as const) : [])].map((v) => (
              <option key={v} value={v}>
                {PAYMENT_METHODS[v]}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} maxLength={1000} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={expense ? "Save changes" : "Add expense"} />
    </form>
  );
}
