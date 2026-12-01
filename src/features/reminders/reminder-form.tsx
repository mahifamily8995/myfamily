"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import type { Member } from "@/components/shared/share-control";
import { isoToLocalInput } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveReminderAction } from "./actions";
import { RECURRENCE, reminderSchema, type ReminderInput, type ReminderRow, type ReminderValues } from "./schema";

function defaultWhen() {
  // Tomorrow 09:00 Singapore time
  const d = new Date(Date.now() + 86_400_000);
  return isoToLocalInput(d.toISOString()).slice(0, 10) + "T09:00";
}

export function ReminderForm({
  reminder,
  members,
  currentUserId,
}: {
  reminder?: ReminderRow;
  members: Member[];
  currentUserId: string;
}) {
  const { close } = useDialog();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState, control } = useForm<ReminderInput, unknown, ReminderValues>({
    resolver: zodResolver(reminderSchema),
    defaultValues: {
      id: reminder?.id,
      title: reminder?.title ?? "",
      notes: reminder?.notes ?? "",
      remind_at_local: reminder ? isoToLocalInput(reminder.remind_at) : defaultWhen(),
      recurrence: reminder?.recurrence ?? "none",
      recipient_ids: reminder?.recipient_ids ?? [currentUserId],
      send_email: reminder?.send_email ?? true,
      is_active: reminder?.is_active ?? true,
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
          const res = await saveReminderAction(v);
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      <Field label="Remind about" htmlFor="title" required error={e.title?.message}>
        <Input id="title" placeholder="e.g. Pay credit card bill, Renew passport" autoFocus={!reminder} {...register("title")} />
      </Field>
      <FormGrid>
        <Field label="When (Singapore time)" htmlFor="remind_at_local" required error={e.remind_at_local?.message}>
          <Input id="remind_at_local" type="datetime-local" {...register("remind_at_local")} />
        </Field>
        <Field label="Repeat" htmlFor="recurrence" hint="Repeats start from the date above">
          <Select id="recurrence" {...register("recurrence")}>
            {Object.entries(RECURRENCE).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>

      <Controller
        control={control}
        name="recipient_ids"
        render={({ field }) => {
          const value = field.value ?? [];
          return (
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-brand-900">
                Who gets this reminder?<span className="ml-0.5 text-red-600">*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const on = value.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => field.onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm",
                        on ? "border-brand-700 bg-brand-700 text-white" : "border-brand-200 bg-white text-brand-800",
                      )}
                    >
                      {m.full_name}
                      {m.id === currentUserId && " (me)"}
                    </button>
                  );
                })}
              </div>
              {e.recipient_ids && <p className="mt-1 text-xs text-red-600">{e.recipient_ids.message}</p>}
            </fieldset>
          );
        }}
      />

      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" rows={2} {...register("notes")} />
      </Field>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Checkbox {...register("send_email")} label="Also send an email" />
        <Checkbox {...register("is_active")} label="Active" />
      </div>
      <p className="text-xs text-slate-500">
        Everyone chosen gets an in-app notification and a phone alert (if they turned on notifications). Reminders are checked
        every 15 minutes.
      </p>
      <FormActions error={error} pending={pending} submitLabel={reminder ? "Save changes" : "Create reminder"} />
    </form>
  );
}
