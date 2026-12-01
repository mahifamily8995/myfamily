"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useDialog } from "@/components/shared/dialog-button";
import { FormActions } from "@/components/shared/form-actions";
import { ShareField } from "@/components/shared/share-field";
import type { Member } from "@/components/shared/share-control";
import { isoToLocalInput, todayISO } from "@/lib/format";
import { deleteEventAction, saveEventAction } from "./actions";
import { EVENT_TYPES, eventSchema, type EventInput, type EventRow, type EventValues } from "./schema";

function splitLocal(iso: string | null | undefined) {
  const v = isoToLocalInput(iso);
  return v ? { date: v.slice(0, 10), time: v.slice(11, 16) } : { date: "", time: "" };
}

export function EventForm({
  event,
  defaultDate,
  members,
  currentUserId,
}: {
  event?: EventRow;
  defaultDate?: string;
  members: Member[];
  currentUserId: string;
}) {
  const { close } = useDialog();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const s = splitLocal(event?.start_at);
  const en = splitLocal(event?.end_at);

  const { register, handleSubmit, formState, control, setValue } = useForm<EventInput, unknown, EventValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      id: event?.id,
      title: event?.title ?? "",
      description: event?.description ?? "",
      event_type: event?.event_type ?? "event",
      all_day: event?.all_day ?? true,
      start_date: s.date || defaultDate || todayISO(),
      start_time: event && !event.all_day ? s.time : "09:00",
      end_date: en.date,
      end_time: event && !event.all_day ? en.time : "",
      location: event?.location ?? "",
      repeat_yearly: event?.repeat_yearly ?? false,
      email_reminder: event?.email_reminder ?? false,
      visibility: event?.visibility ?? "family",
      shared_with: event?.shared_with ?? [],
    },
  });
  const allDay = useWatch({ control, name: "all_day" });
  const e = formState.errors;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        start(async () => {
          setError(null);
          const res = await saveEventAction(v);
          if (res.ok) close();
          else setError(res.error);
        }),
      )}
    >
      <FormGrid>
        <Field label="Title" htmlFor="title" required error={e.title?.message}>
          <Input id="title" placeholder="e.g. Amma's birthday, Dentist" autoFocus={!event} {...register("title")} />
        </Field>
        <Field label="Type" htmlFor="event_type">
          <Select
            id="event_type"
            {...register("event_type", {
              onChange: (ev: React.ChangeEvent<HTMLSelectElement>) => {
                if (ev.target.value === "birthday" || ev.target.value === "anniversary") {
                  setValue("repeat_yearly", true);
                  setValue("all_day", true);
                }
              },
            })}
          >
            {Object.entries(EVENT_TYPES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
      </FormGrid>
      <Checkbox {...register("all_day")} label="All day" />
      <FormGrid>
        <Field label="Starts" htmlFor="start_date" required error={e.start_date?.message ?? e.start_time?.message}>
          <div className="flex gap-2">
            <Input id="start_date" type="date" {...register("start_date")} />
            {!allDay && <Input type="time" aria-label="Start time" className="w-32" {...register("start_time")} />}
          </div>
        </Field>
        <Field label="Ends (optional)" htmlFor="end_date" error={e.end_date?.message}>
          <div className="flex gap-2">
            <Input id="end_date" type="date" {...register("end_date")} />
            {!allDay && <Input type="time" aria-label="End time" className="w-32" {...register("end_time")} />}
          </div>
        </Field>
        <Field label="Location" htmlFor="location">
          <Input id="location" {...register("location")} />
        </Field>
      </FormGrid>
      <Field label="Details" htmlFor="description">
        <Textarea id="description" rows={2} {...register("description")} />
      </Field>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Checkbox {...register("repeat_yearly")} label="Repeats every year" />
        <Checkbox {...register("email_reminder")} label="Email reminder before it" />
      </div>
      <ShareField control={control} setValue={setValue} members={members} currentUserId={currentUserId} />
      <FormActions error={error} pending={pending} submitLabel={event ? "Save changes" : "Add event"} />
      {event && (
        <div className="border-t border-brand-50 pt-3">
          <ConfirmButton
            action={() => deleteEventAction(event.id)}
            title={`Delete "${event.title}"?`}
            variant="danger-outline"
            size="sm"
            onDone={close}
          >
            Delete event
          </ConfirmButton>
        </div>
      )}
    </form>
  );
}
