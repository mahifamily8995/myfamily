"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, FormError, FormGrid, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { MODULE_UI } from "@/lib/modules";
import type { ModuleKey } from "@/types/db";
import {
  deleteCategoryAction,
  saveCategoryAction,
  saveSettingsAction,
  setModuleEnabledAction,
} from "./actions";

export function ModuleToggles({ modules }: { modules: { key: ModuleKey; name: string; is_enabled: boolean }[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <ul className="divide-y divide-brand-50">
      {modules.map((m) => {
        const Icon = MODULE_UI[m.key].icon;
        return (
          <li key={m.key} className="flex items-center justify-between gap-3 py-2.5">
            <span className="flex items-center gap-2 text-sm">
              <Icon className="h-4 w-4 text-gold-600" /> {m.name}
            </span>
            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={m.is_enabled}
                disabled={pending}
                onChange={(e) =>
                  start(async () => {
                    await setModuleEnabledAction(m.key, e.target.checked);
                    router.refresh();
                  })
                }
                aria-label={`${m.name} enabled`}
              />
              <span className="h-6 w-11 rounded-full bg-slate-200 transition peer-checked:bg-brand-700 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-400" />
              <span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5 peer-checked:bg-gold-300" />
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export function ReminderSettingsForm({
  values,
}: {
  values: {
    reminder_hour_local: number;
    emi_reminder_days_before: number;
    event_reminder_days_before: number;
    default_currency: "SGD" | "INR";
  };
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        setError(null);
        setMessage(null);
        start(async () => {
          const res = await saveSettingsAction({
            reminder_hour_local: fd.reminder_hour_local ?? "8",
            emi_reminder_days_before: fd.emi_reminder_days_before ?? "3",
            event_reminder_days_before: fd.event_reminder_days_before ?? "1",
            default_currency: (fd.default_currency as "SGD" | "INR") ?? "SGD",
          });
          if (res.ok) setMessage(res.message ?? "Saved.");
          else setError(res.error);
        });
      }}
    >
      <FormGrid>
        <Field label="Daily reminder time (Singapore)" htmlFor="hour" hint="When EMI/event reminders go out">
          <Select id="hour" name="reminder_hour_local" defaultValue={values.reminder_hour_local}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Default currency" htmlFor="cur">
          <Select id="cur" name="default_currency" defaultValue={values.default_currency}>
            <option value="SGD">SGD (S$)</option>
            <option value="INR">INR (₹)</option>
          </Select>
        </Field>
        <Field label="EMI reminder: days before due" htmlFor="emi">
          <Input id="emi" name="emi_reminder_days_before" type="number" min={0} max={30} defaultValue={values.emi_reminder_days_before} />
        </Field>
        <Field label="Event reminder: days before" htmlFor="ev">
          <Input id="ev" name="event_reminder_days_before" type="number" min={0} max={30} defaultValue={values.event_reminder_days_before} />
        </Field>
      </FormGrid>
      <FormError message={error} />
      {message && <p className="text-sm text-emerald-700">{message}</p>}
      <Button type="submit" loading={pending}>
        Save settings
      </Button>
    </form>
  );
}

type Category = { id: string; name: string; color: string; is_active: boolean };

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [editing, setEditing] = useState<Category | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function openFor(c: Category | null) {
    setEditing(c);
    setError(null);
    setOpen(true);
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={() => openFor(null)}>
          <Plus className="h-4 w-4" /> Add category
        </Button>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-2 rounded-lg border border-brand-100 px-3 py-2">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color }} />
            <span className="flex-1 truncate text-sm">{c.name}</span>
            {!c.is_active && <Badge tone="slate">Hidden</Badge>}
            <Button variant="ghost" size="icon" onClick={() => openFor(c)} aria-label={`Edit ${c.name}`}>
              <Pencil className="h-4 w-4" />
            </Button>
            <ConfirmButton
              action={() => deleteCategoryAction(c.id)}
              title={`Delete "${c.name}"?`}
              message="Existing expenses in this category will become uncategorised. Tip: hide it instead to keep history."
            />
          </li>
        ))}
      </ul>
      <Modal open={open} onOpenChange={setOpen} title={editing ? "Edit category" : "Add category"} size="sm">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const res = await saveCategoryAction({
                id: editing?.id,
                name: String(fd.get("name") ?? ""),
                color: String(fd.get("color") ?? "#5b34a8"),
                is_active: fd.get("is_active") === "on",
              });
              if (res.ok) {
                setOpen(false);
                router.refresh();
              } else setError(res.error);
            });
          }}
        >
          <Field label="Name" htmlFor="cat-name" required>
            <Input id="cat-name" name="name" defaultValue={editing?.name} required maxLength={60} />
          </Field>
          <Field label="Colour" htmlFor="cat-color">
            <Input id="cat-color" name="color" type="color" defaultValue={editing?.color ?? "#5b34a8"} className="h-10 w-20 p-1" />
          </Field>
          <Checkbox name="is_active" defaultChecked={editing?.is_active ?? true} label="Show in expense forms" />
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
