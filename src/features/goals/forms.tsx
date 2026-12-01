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
import { addContributionAction, saveGoalAction } from "./actions";
import {
  contributionSchema,
  GOAL_TYPES,
  goalSchema,
  type ContributionInput,
  type ContributionValues,
  type GoalInput,
  type GoalRow,
  type GoalValues,
} from "./schema";

export function GoalForm({
  goal,
  members,
  currentUserId,
  kids,
  defaultChildId,
}: {
  goal?: GoalRow;
  members: Member[];
  currentUserId: string;
  kids: { id: string; full_name: string }[];
  defaultChildId?: string;
}) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState, control, setValue } = useForm<GoalInput, unknown, GoalValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      id: goal?.id,
      name: goal?.name ?? "",
      goal_type: goal?.goal_type ?? (defaultChildId ? "education" : "house"),
      target_amount: goal?.target_amount ?? ("" as unknown as number),
      currency: goal?.currency ?? "SGD",
      target_date: goal?.target_date ?? "",
      starting_amount: goal?.starting_amount ?? 0,
      child_id: goal?.child_id ?? defaultChildId ?? "",
      status: goal?.status ?? "active",
      notes: goal?.notes ?? "",
      visibility: goal?.visibility ?? "family",
      shared_with: goal?.shared_with ?? [],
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
          const res = await saveGoalAction(v);
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      <FormGrid>
        <Field label="Goal name" htmlFor="name" required error={e.name?.message}>
          <Input id="name" placeholder="e.g. HDB downpayment" {...register("name")} />
        </Field>
        <Field label="Type" htmlFor="goal_type">
          <Select id="goal_type" {...register("goal_type")}>
            {Object.entries(GOAL_TYPES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Target amount" htmlFor="target_amount" required error={e.target_amount?.message}>
          <div className="flex gap-2">
            <Select {...register("currency")} className="w-24 shrink-0" aria-label="Currency">
              <option value="SGD">SGD</option>
              <option value="INR">INR</option>
            </Select>
            <Input id="target_amount" type="number" inputMode="decimal" step="0.01" min="0" {...register("target_amount")} />
          </div>
        </Field>
        <Field label="Target date" htmlFor="target_date">
          <Input id="target_date" type="date" {...register("target_date")} />
        </Field>
        <Field label="Already saved" htmlFor="starting_amount" hint="Amount saved before you started tracking">
          <Input id="starting_amount" type="number" inputMode="decimal" step="0.01" min="0" {...register("starting_amount")} />
        </Field>
        <Field label="For child (optional)" htmlFor="child_id">
          <Select id="child_id" {...register("child_id")}>
            <option value="">—</option>
            {kids.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" {...register("status")}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="achieved">Achieved 🎉</option>
          </Select>
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={goal ? "Save changes" : "Add goal"} />
    </form>
  );
}

export function ContributionForm({ goalId, currency }: { goalId: string; currency: string }) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [kind, setKind] = useState<"add" | "withdraw">("add");
  const { register, handleSubmit, formState } = useForm<ContributionInput, unknown, ContributionValues>({
    resolver: zodResolver(contributionSchema),
    defaultValues: { goal_id: goalId, contribution_date: todayISO(), amount: "" as unknown as number, notes: "" },
  });
  const e = formState.errors;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        start(async () => {
          setError(null);
          const amount = Math.abs(v.amount) * (kind === "withdraw" ? -1 : 1);
          const res = await addContributionAction({ ...v, amount });
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      <div className="grid grid-cols-2 gap-2">
        {(["add", "withdraw"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={
              kind === k
                ? "rounded-xl border border-gold-500 bg-gold-50 py-2 text-sm font-semibold text-brand-900"
                : "rounded-xl border border-brand-100 py-2 text-sm text-slate-600"
            }
          >
            {k === "add" ? "Add money" : "Withdraw"}
          </button>
        ))}
      </div>
      <FormGrid>
        <Field label={`Amount (${currency})`} htmlFor="amount" required error={e.amount?.message}>
          <Input id="amount" type="number" inputMode="decimal" step="0.01" min="0" autoFocus {...register("amount")} />
        </Field>
        <Field label="Date" htmlFor="contribution_date" required>
          <Input id="contribution_date" type="date" {...register("contribution_date")} />
        </Field>
      </FormGrid>
      <Field label="Note" htmlFor="notes">
        <Input id="notes" maxLength={200} {...register("notes")} />
      </Field>
      <FormActions error={error} pending={pending} submitLabel="Save" />
    </form>
  );
}
