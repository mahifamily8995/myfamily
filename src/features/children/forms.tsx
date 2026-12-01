"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import { ShareField } from "@/components/shared/share-field";
import type { Member } from "@/components/shared/share-control";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  saveChildAction,
  saveChildDateAction,
  saveFeeAction,
  toggleFeePaidAction,
  uploadDocumentAction,
} from "./actions";
import {
  childDateSchema,
  childSchema,
  feeSchema,
  MAX_DOC_BYTES,
  type ChildDateInput,
  type ChildDateRow,
  type ChildDateValues,
  type ChildInput,
  type ChildRow,
  type ChildValues,
  type FeeInput,
  type FeeRow,
  type FeeValues,
} from "./schema";

function useSave() {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function run(fn: () => Promise<{ ok: boolean; error?: string; data?: { id: string } }>, after?: (id?: string) => void) {
    start(async () => {
      setError(null);
      const res = await fn();
      if (res.ok) {
        close();
        if (after) after(res.data?.id);
        else router.refresh();
      } else setError(res.error ?? "Something went wrong.");
    });
  }
  return { error, pending, run, router };
}

export function ChildForm({
  child,
  members,
  currentUserId,
  accounts,
}: {
  child?: ChildRow;
  members: Member[];
  currentUserId: string;
  accounts: { id: string; full_name: string }[];
}) {
  const { error, pending, run, router } = useSave();
  const { register, handleSubmit, formState, control, setValue } = useForm<ChildInput, unknown, ChildValues>({
    resolver: zodResolver(childSchema),
    defaultValues: {
      id: child?.id,
      full_name: child?.full_name ?? "",
      date_of_birth: child?.date_of_birth ?? "",
      profile_id: child?.profile_id ?? "",
      school: child?.school ?? "",
      grade: child?.grade ?? "",
      academic_year: child?.academic_year ?? String(new Date().getFullYear()),
      notes: child?.notes ?? "",
      visibility: child?.visibility ?? "family",
      shared_with: child?.shared_with ?? [],
    },
  });
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        run(
          () => saveChildAction(v),
          (id) => (child ? router.refresh() : router.push(`/children/${id}`)),
        ),
      )}
    >
      <FormGrid>
        <Field label="Child's name" htmlFor="full_name" required error={e.full_name?.message}>
          <Input id="full_name" {...register("full_name")} />
        </Field>
        <Field label="Date of birth" htmlFor="date_of_birth">
          <Input id="date_of_birth" type="date" {...register("date_of_birth")} />
        </Field>
        <Field label="School" htmlFor="school">
          <Input id="school" {...register("school")} />
        </Field>
        <Field label="Grade / class" htmlFor="grade">
          <Input id="grade" placeholder="e.g. Primary 3, Grade 5" {...register("grade")} />
        </Field>
        <Field label="Academic year" htmlFor="academic_year">
          <Input id="academic_year" placeholder="e.g. 2026" {...register("academic_year")} />
        </Field>
        <Field label="Linked login (optional)" htmlFor="profile_id" hint="If this child has their own account">
          <Select id="profile_id" {...register("profile_id")}>
            <option value="">—</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes" hint="Allergies, bus number, teacher names…">
        <Textarea id="notes" rows={3} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={child ? "Save changes" : "Add child"} />
    </form>
  );
}

export function FeeForm({ childId, fee }: { childId: string; fee?: FeeRow }) {
  const { error, pending, run } = useSave();
  const { register, handleSubmit, formState } = useForm<FeeInput, unknown, FeeValues>({
    resolver: zodResolver(feeSchema),
    defaultValues: {
      id: fee?.id,
      child_id: childId,
      title: fee?.title ?? "",
      amount: fee?.amount ?? ("" as unknown as number),
      currency: fee?.currency ?? "SGD",
      due_date: fee?.due_date ?? "",
      is_paid: fee?.is_paid ?? false,
      paid_on: fee?.paid_on ?? "",
      notes: fee?.notes ?? "",
    },
  });
  const e = formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => run(() => saveFeeAction(v)))}>
      <FormGrid>
        <Field label="Fee for" htmlFor="title" required error={e.title?.message}>
          <Input id="title" placeholder="e.g. Term 1 school fees" {...register("title")} />
        </Field>
        <Field label="Amount" htmlFor="amount" required error={e.amount?.message}>
          <div className="flex gap-2">
            <Select {...register("currency")} className="w-24 shrink-0" aria-label="Currency">
              <option value="SGD">SGD</option>
              <option value="INR">INR</option>
            </Select>
            <Input id="amount" type="number" inputMode="decimal" step="0.01" min="0" {...register("amount")} />
          </div>
        </Field>
        <Field label="Due date" htmlFor="due_date">
          <Input id="due_date" type="date" {...register("due_date")} />
        </Field>
        <Field label="Paid on" htmlFor="paid_on">
          <Input id="paid_on" type="date" {...register("paid_on")} />
        </Field>
      </FormGrid>
      <Checkbox {...register("is_paid")} label="Already paid" />
      <Field label="Notes" htmlFor="notes">
        <Input id="notes" {...register("notes")} />
      </Field>
      <FormActions error={error} pending={pending} submitLabel={fee ? "Save changes" : "Add fee"} />
    </form>
  );
}

export function ChildDateForm({ childId, item }: { childId: string; item?: ChildDateRow }) {
  const { error, pending, run } = useSave();
  const { register, handleSubmit, formState } = useForm<ChildDateInput, unknown, ChildDateValues>({
    resolver: zodResolver(childDateSchema),
    defaultValues: {
      id: item?.id,
      child_id: childId,
      title: item?.title ?? "",
      event_date: item?.event_date ?? todayISO(),
      email_reminder: item?.email_reminder ?? true,
      notes: item?.notes ?? "",
    },
  });
  const e = formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => run(() => saveChildDateAction(v)))}>
      <FormGrid>
        <Field label="What" htmlFor="title" required error={e.title?.message}>
          <Input id="title" placeholder="e.g. PSLE exam, Parent-teacher meeting" {...register("title")} />
        </Field>
        <Field label="Date" htmlFor="event_date" required error={e.event_date?.message}>
          <Input id="event_date" type="date" {...register("event_date")} />
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Input id="notes" {...register("notes")} />
      </Field>
      <Checkbox {...register("email_reminder")} label="Send a reminder email the day before" />
      <FormActions error={error} pending={pending} submitLabel={item ? "Save changes" : "Add date"} />
    </form>
  );
}

export function DocumentForm({ childId }: { childId: string }) {
  const { error, pending, run } = useSave();
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const file = fd.get("file");
        if (file instanceof File && file.size > MAX_DOC_BYTES) {
          setLocalError("File is larger than 10 MB.");
          return;
        }
        setLocalError(null);
        fd.set("child_id", childId);
        run(() => uploadDocumentAction(fd));
      }}
    >
      <Field label="Title" htmlFor="doc-title" required>
        <Input id="doc-title" name="title" required maxLength={100} placeholder="e.g. Birth certificate, Report card 2026" />
      </Field>
      <Field label="File" htmlFor="doc-file" hint="PDF, photo, Word, Excel or text — up to 10 MB. Optional: you can save just a note.">
        <Input
          id="doc-file"
          name="file"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx,.txt,image/*,application/pdf"
          className="py-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-brand-100 file:px-3 file:py-1 file:text-sm file:text-brand-800"
        />
      </Field>
      <Field label="Notes" htmlFor="doc-notes">
        <Textarea id="doc-notes" name="notes" rows={2} maxLength={500} />
      </Field>
      <FormActions error={localError ?? error} pending={pending} submitLabel="Save document" />
    </form>
  );
}

export function FeePaidToggle({ id, paid, editable }: { id: string; paid: boolean; editable: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const cls = cn(
    "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium",
    paid ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700",
  );
  if (!editable) return <span className={cls}>{paid ? "Paid" : "Unpaid"}</span>;
  return (
    <button
      type="button"
      disabled={pending}
      className={cn(cls, "hover:shadow-sm")}
      onClick={() =>
        start(async () => {
          await toggleFeePaidAction(id, !paid);
          router.refresh();
        })
      }
      aria-pressed={paid}
      title={paid ? "Tap to mark unpaid" : "Tap to mark paid"}
    >
      {paid && <Check className="h-3 w-3" />}
      {paid ? "Paid" : "Mark paid"}
    </button>
  );
}
