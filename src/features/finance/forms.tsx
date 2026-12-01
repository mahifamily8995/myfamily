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
import { saveAccountAction, saveIncomeAction } from "./actions";
import {
  ACCOUNT_TYPES,
  accountSchema,
  INCOME_CATEGORIES,
  incomeSchema,
  type AccountInput,
  type AccountRow,
  type AccountValues,
  type IncomeInput,
  type IncomeRow,
  type IncomeValues,
} from "./schema";

type Common = { members: Member[]; currentUserId: string };

function CurrencyAmount({
  label,
  currencyProps,
  amountProps,
  error,
  allowNegative,
}: {
  label: string;
  currencyProps: React.SelectHTMLAttributes<HTMLSelectElement>;
  amountProps: React.InputHTMLAttributes<HTMLInputElement>;
  error?: string;
  allowNegative?: boolean;
}) {
  return (
    <Field label={label} htmlFor="amount" required error={error}>
      <div className="flex gap-2">
        <Select {...currencyProps} className="w-24 shrink-0" aria-label="Currency">
          <option value="SGD">SGD</option>
          <option value="INR">INR</option>
        </Select>
        <Input id="amount" type="number" inputMode="decimal" step="0.01" min={allowNegative ? undefined : 0} {...amountProps} />
      </div>
    </Field>
  );
}

export function AccountForm({ account, members, currentUserId }: Common & { account?: AccountRow }) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState, control, setValue } = useForm<AccountInput, unknown, AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      id: account?.id,
      name: account?.name ?? "",
      account_type: account?.account_type ?? "bank",
      institution: account?.institution ?? "",
      account_ref: account?.account_ref ?? "",
      currency: account?.currency ?? "SGD",
      balance: account?.balance ?? ("" as unknown as number),
      as_of_date: account?.as_of_date ?? todayISO(),
      notes: account?.notes ?? "",
      visibility: account?.visibility ?? "private",
      shared_with: account?.shared_with ?? [],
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
          const res = await saveAccountAction(v);
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      <FormGrid>
        <Field label="Account name" htmlFor="name" required error={e.name?.message}>
          <Input id="name" placeholder="e.g. DBS Multiplier" {...register("name")} />
        </Field>
        <Field label="Type" htmlFor="account_type">
          <Select id="account_type" {...register("account_type")}>
            {Object.entries(ACCOUNT_TYPES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Bank / institution" htmlFor="institution">
          <Input id="institution" placeholder="e.g. DBS, HDFC, CPF" {...register("institution")} />
        </Field>
        <Field label="Reference" htmlFor="account_ref" hint="Last 4 digits or nickname only">
          <Input id="account_ref" maxLength={30} {...register("account_ref")} />
        </Field>
        <CurrencyAmount
          label="Current balance"
          currencyProps={register("currency")}
          amountProps={register("balance")}
          error={e.balance?.message}
          allowNegative
        />
        <Field label="Balance as of" htmlFor="as_of_date" required error={e.as_of_date?.message}>
          <Input id="as_of_date" type="date" {...register("as_of_date")} />
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={account ? "Save changes" : "Add account"} />
    </form>
  );
}

export function IncomeForm({ income, members, currentUserId }: Common & { income?: IncomeRow }) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState, control, setValue } = useForm<IncomeInput, unknown, IncomeValues>({
    resolver: zodResolver(incomeSchema),
    defaultValues: {
      id: income?.id,
      income_date: income?.income_date ?? todayISO(),
      source: income?.source ?? "",
      category: income?.category ?? "salary",
      amount: income?.amount ?? ("" as unknown as number),
      currency: income?.currency ?? "SGD",
      received_by: income?.received_by ?? currentUserId,
      notes: income?.notes ?? "",
      visibility: income?.visibility ?? "private",
      shared_with: income?.shared_with ?? [],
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
          const res = await saveIncomeAction(v);
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      <FormGrid>
        <CurrencyAmount
          label="Amount"
          currencyProps={register("currency")}
          amountProps={register("amount")}
          error={e.amount?.message}
        />
        <Field label="Date received" htmlFor="income_date" required error={e.income_date?.message}>
          <Input id="income_date" type="date" {...register("income_date")} />
        </Field>
        <Field label="Source" htmlFor="source" required error={e.source?.message}>
          <Input id="source" placeholder="e.g. Company salary" {...register("source")} />
        </Field>
        <Field label="Type" htmlFor="category">
          <Select id="category" {...register("category")}>
            {Object.entries(INCOME_CATEGORIES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Received by" htmlFor="received_by">
          <Select id="received_by" {...register("received_by")}>
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={income ? "Save changes" : "Add income"} />
    </form>
  );
}
