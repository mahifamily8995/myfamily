"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import { ShareField } from "@/components/shared/share-field";
import type { Member } from "@/components/shared/share-control";
import { saveActivityAction } from "./actions";
import {
  ACTIVITY_TYPES,
  activitySchema,
  FEE_FREQUENCIES,
  WEEKDAYS,
  type ActivityInput,
  type ActivityRow,
  type ActivityValues,
} from "./schema";

export function ActivityForm({
  activity,
  members,
  currentUserId,
  kids,
}: {
  activity?: ActivityRow;
  members: Member[];
  currentUserId: string;
  kids: { id: string; full_name: string }[];
}) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState, control, setValue } = useForm<ActivityInput, unknown, ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      id: activity?.id,
      child_id: activity?.child_id ?? kids[0]?.id ?? "",
      name: activity?.name ?? "",
      activity_type: activity?.activity_type ?? "tuition",
      teacher_name: activity?.teacher_name ?? "",
      contact_phone: activity?.contact_phone ?? "",
      contact_email: activity?.contact_email ?? "",
      location: activity?.location ?? "",
      fee_amount: activity?.fee_amount ?? "",
      currency: activity?.currency ?? "SGD",
      fee_frequency: activity?.fee_frequency ?? "monthly",
      start_date: activity?.start_date ?? "",
      end_date: activity?.end_date ?? "",
      is_active: activity?.is_active ?? true,
      notes: activity?.notes ?? "",
      schedules: activity?.activity_schedules.map((s) => ({
        weekday: s.weekday,
        start_time: s.start_time.slice(0, 5),
        end_time: s.end_time.slice(0, 5),
      })) ?? [{ weekday: 6, start_time: "10:00", end_time: "11:00" }],
      visibility: activity?.visibility ?? "family",
      shared_with: activity?.shared_with ?? [],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "schedules" });
  const e = formState.errors;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        start(async () => {
          setError(null);
          const res = await saveActivityAction(v);
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      <FormGrid>
        <Field label="Class / activity" htmlFor="name" required error={e.name?.message}>
          <Input id="name" placeholder="e.g. Maths tuition, Piano" {...register("name")} />
        </Field>
        <Field label="Type" htmlFor="activity_type">
          <Select id="activity_type" {...register("activity_type")}>
            {Object.entries(ACTIVITY_TYPES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Child" htmlFor="child_id">
          <Select id="child_id" {...register("child_id")}>
            <option value="">Whole family / other</option>
            {kids.map((k) => (
              <option key={k.id} value={k.id}>
                {k.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Location" htmlFor="location">
          <Input id="location" {...register("location")} />
        </Field>
      </FormGrid>

      <fieldset className="space-y-2 rounded-xl border border-brand-100 bg-brand-50/40 p-3">
        <legend className="px-1 text-sm font-medium text-brand-900">Weekly schedule</legend>
        {fields.map((f, i) => (
          <div key={f.id} className="flex flex-wrap items-center gap-2">
            <Select {...register(`schedules.${i}.weekday`)} className="w-32" aria-label="Day">
              {WEEKDAYS.map((d, idx) => (
                <option key={d} value={idx}>
                  {d}
                </option>
              ))}
            </Select>
            <Input type="time" {...register(`schedules.${i}.start_time`)} className="w-28" aria-label="Start time" />
            <span className="text-slate-400">–</span>
            <Input type="time" {...register(`schedules.${i}.end_time`)} className="w-28" aria-label="End time" />
            <Button variant="ghost" size="icon" onClick={() => remove(i)} aria-label="Remove time slot">
              <X className="h-4 w-4" />
            </Button>
            {e.schedules?.[i]?.end_time && (
              <p className="w-full text-xs text-red-600">{e.schedules[i]?.end_time?.message}</p>
            )}
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => append({ weekday: 1, start_time: "16:00", end_time: "17:00" })}
        >
          <Plus className="h-4 w-4" /> Add time slot
        </Button>
      </fieldset>

      <FormGrid>
        <Field label="Teacher / coach" htmlFor="teacher_name">
          <Input id="teacher_name" {...register("teacher_name")} />
        </Field>
        <Field label="Phone" htmlFor="contact_phone">
          <Input id="contact_phone" type="tel" {...register("contact_phone")} />
        </Field>
        <Field label="Email" htmlFor="contact_email" error={e.contact_email?.message}>
          <Input id="contact_email" type="email" {...register("contact_email")} />
        </Field>
        <Field label="Fee" htmlFor="fee_amount">
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <Select {...register("currency")} className="w-24 shrink-0" aria-label="Currency">
              <option value="SGD">SGD</option>
              <option value="INR">INR</option>
            </Select>
            <Input id="fee_amount" className="flex-1 basis-24" type="number" inputMode="decimal" step="0.01" min="0" {...register("fee_amount")} />
            <Select {...register("fee_frequency")} className="w-full sm:w-36 sm:shrink-0" aria-label="Fee frequency">
              <option value="">—</option>
              {Object.entries(FEE_FREQUENCIES).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
        </Field>
        <Field label="Start date" htmlFor="start_date">
          <Input id="start_date" type="date" {...register("start_date")} />
        </Field>
        <Field label="End date" htmlFor="end_date" error={e.end_date?.message}>
          <Input id="end_date" type="date" {...register("end_date")} />
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <Checkbox {...register("is_active")} label="Currently active" />
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={activity ? "Save changes" : "Add class"} />
    </form>
  );
}
