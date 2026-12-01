"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import { ShareField } from "@/components/shared/share-field";
import type { Member } from "@/components/shared/share-control";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  addPackingItemAction,
  addPackingPresetAction,
  saveItineraryAction,
  saveTripAction,
  saveTripExpenseAction,
  togglePackedAction,
} from "./actions";
import {
  itinerarySchema,
  PACKING_PRESET,
  TRIP_EXPENSE_CATEGORIES,
  TRIP_STATUS,
  tripExpenseSchema,
  tripSchema,
  type ItineraryInput,
  type ItineraryRow,
  type ItineraryValues,
  type TripExpenseInput,
  type TripExpenseRow,
  type TripExpenseValues,
  type TripInput,
  type TripRow,
  type TripValues,
} from "./schema";

function useSave() {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function run(
    fn: () => Promise<{ ok: boolean; error?: string; data?: { id: string } }>,
    after?: (id?: string) => void,
  ) {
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

export function TripForm({ trip, members, currentUserId }: { trip?: TripRow; members: Member[]; currentUserId: string }) {
  const { error, pending, run, router } = useSave();
  const { register, handleSubmit, formState, control, setValue } = useForm<TripInput, unknown, TripValues>({
    resolver: zodResolver(tripSchema),
    defaultValues: {
      id: trip?.id,
      title: trip?.title ?? "",
      destination: trip?.destination ?? "",
      start_date: trip?.start_date ?? todayISO(),
      end_date: trip?.end_date ?? todayISO(),
      budget: trip?.budget ?? "",
      currency: trip?.currency ?? "SGD",
      status: trip?.status ?? "planning",
      notes: trip?.notes ?? "",
      visibility: trip?.visibility ?? "family",
      shared_with: trip?.shared_with ?? [],
    },
  });
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        run(
          () => saveTripAction(v),
          (id) => (trip ? router.refresh() : router.push(`/trips/${id}`)),
        ),
      )}
    >
      <FormGrid>
        <Field label="Trip name" htmlFor="title" required error={e.title?.message}>
          <Input id="title" placeholder="e.g. December holidays" {...register("title")} />
        </Field>
        <Field label="Destination" htmlFor="destination" required error={e.destination?.message}>
          <Input id="destination" placeholder="e.g. Chennai, Bali" {...register("destination")} />
        </Field>
        <Field label="From" htmlFor="start_date" required error={e.start_date?.message}>
          <Input id="start_date" type="date" {...register("start_date")} />
        </Field>
        <Field label="To" htmlFor="end_date" required error={e.end_date?.message}>
          <Input id="end_date" type="date" {...register("end_date")} />
        </Field>
        <Field label="Budget" htmlFor="budget">
          <div className="flex gap-2">
            <Select {...register("currency")} className="w-24 shrink-0" aria-label="Currency">
              <option value="SGD">SGD</option>
              <option value="INR">INR</option>
            </Select>
            <Input id="budget" type="number" inputMode="decimal" step="0.01" min="0" {...register("budget")} />
          </div>
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" {...register("status")}>
            {Object.entries(TRIP_STATUS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes" hint="Booking references, hotel address, emergency contacts…">
        <Textarea id="notes" rows={3} {...register("notes")} />
      </Field>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={trip ? "Save changes" : "Create trip"} />
    </form>
  );
}

export function TripExpenseForm({
  tripId,
  currency,
  defaultDate,
  item,
}: {
  tripId: string;
  currency: "SGD" | "INR";
  defaultDate: string;
  item?: TripExpenseRow;
}) {
  const { error, pending, run } = useSave();
  const { register, handleSubmit, formState } = useForm<TripExpenseInput, unknown, TripExpenseValues>({
    resolver: zodResolver(tripExpenseSchema),
    defaultValues: {
      id: item?.id,
      trip_id: tripId,
      expense_date: item?.expense_date ?? defaultDate,
      category: item?.category ?? "food",
      description: item?.description ?? "",
      amount: item?.amount ?? ("" as unknown as number),
      currency: item?.currency ?? currency,
    },
  });
  const e = formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => run(() => saveTripExpenseAction(v)))}>
      <FormGrid>
        <Field label="Amount" htmlFor="amount" required error={e.amount?.message}>
          <div className="flex gap-2">
            <Select {...register("currency")} className="w-24 shrink-0" aria-label="Currency">
              <option value="SGD">SGD</option>
              <option value="INR">INR</option>
            </Select>
            <Input id="amount" type="number" inputMode="decimal" step="0.01" min="0" autoFocus {...register("amount")} />
          </div>
        </Field>
        <Field label="Date" htmlFor="expense_date" required>
          <Input id="expense_date" type="date" {...register("expense_date")} />
        </Field>
        <Field label="Category" htmlFor="category">
          <Select id="category" {...register("category")}>
            {Object.entries(TRIP_EXPENSE_CATEGORIES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Description" htmlFor="description">
          <Input id="description" {...register("description")} />
        </Field>
      </FormGrid>
      <FormActions error={error} pending={pending} submitLabel={item ? "Save changes" : "Add spend"} />
    </form>
  );
}

export function ItineraryForm({ tripId, defaultDate, item }: { tripId: string; defaultDate: string; item?: ItineraryRow }) {
  const { error, pending, run } = useSave();
  const { register, handleSubmit, formState } = useForm<ItineraryInput, unknown, ItineraryValues>({
    resolver: zodResolver(itinerarySchema),
    defaultValues: {
      id: item?.id,
      trip_id: tripId,
      item_date: item?.item_date ?? defaultDate,
      start_time: item?.start_time?.slice(0, 5) ?? "",
      title: item?.title ?? "",
      location: item?.location ?? "",
      notes: item?.notes ?? "",
    },
  });
  const e = formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => run(() => saveItineraryAction(v)))}>
      <FormGrid>
        <Field label="What" htmlFor="title" required error={e.title?.message}>
          <Input id="title" placeholder="e.g. Flight SQ 528, Temple visit" {...register("title")} />
        </Field>
        <Field label="Location" htmlFor="location">
          <Input id="location" {...register("location")} />
        </Field>
        <Field label="Day" htmlFor="item_date" required>
          <Input id="item_date" type="date" {...register("item_date")} />
        </Field>
        <Field label="Time" htmlFor="start_time">
          <Input id="start_time" type="time" {...register("start_time")} />
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <FormActions error={error} pending={pending} submitLabel={item ? "Save changes" : "Add to itinerary"} />
    </form>
  );
}

/** Inline "add item" row for the packing list. */
export function PackingAdd({ tripId, members, showPreset }: { tripId: string; members: Member[]; showPreset: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <form
        ref={ref}
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () => {
            setError(null);
            const res = await addPackingItemAction({
              trip_id: tripId,
              item: String(fd.get("item") ?? ""),
              quantity: Number(fd.get("quantity") ?? 1),
              assigned_to: String(fd.get("assigned_to") ?? ""),
              category: null,
            });
            if (res.ok) {
              ref.current?.reset();
              router.refresh();
            } else setError(res.error);
          });
        }}
      >
        <Input name="item" placeholder="Add an item…" required maxLength={80} className="min-w-0 flex-1 basis-40" aria-label="Item" />
        <Input name="quantity" type="number" min={1} max={99} defaultValue={1} className="w-16" aria-label="Quantity" />
        <Select name="assigned_to" className="w-32" aria-label="Who packs it">
          <option value="">Anyone</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.full_name}
            </option>
          ))}
        </Select>
        <Button type="submit" size="md" loading={pending} aria-label="Add item">
          <Plus className="h-4 w-4" />
        </Button>
      </form>
      {showPreset && (
        <Button
          variant="outline"
          size="sm"
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await addPackingPresetAction(tripId, PACKING_PRESET);
              if (res.ok) router.refresh();
              else setError(res.error);
            })
          }
        >
          <ListChecks className="h-4 w-4" /> Add a starter checklist
        </Button>
      )}
      <FormError message={error} />
    </div>
  );
}

/** Tick box for a packing item — updates instantly. */
export function PackedToggle({ id, packed, label, editable }: { id: string; packed: boolean; label: string; editable: boolean }) {
  const router = useRouter();
  const [optimistic, setOptimistic] = useOptimistic(packed);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      disabled={!editable}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          await togglePackedAction(id, !optimistic);
          router.refresh();
        })
      }
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition",
        optimistic ? "border-emerald-500 bg-emerald-500 text-white" : "border-brand-200 bg-white",
        !editable && "cursor-default opacity-70",
      )}
      role="checkbox"
      aria-checked={optimistic}
      aria-label={`${label} packed`}
    >
      {optimistic && <Check className="h-4 w-4" />}
    </button>
  );
}
