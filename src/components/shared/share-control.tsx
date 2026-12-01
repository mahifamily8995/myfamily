"use client";

import { Globe, Lock, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Visibility } from "@/types/db";

export type Member = { id: string; full_name: string };

const OPTIONS: { value: Visibility; label: string; hint: string; icon: typeof Lock }[] = [
  { value: "private", label: "Only me", hint: "Private", icon: Lock },
  { value: "family", label: "Family", hint: "Everyone with access", icon: Globe },
  { value: "selected", label: "Selected", hint: "Choose people", icon: Users },
];

/** "Who can see this?" picker used on every module form. */
export function ShareControl({
  visibility,
  sharedWith,
  onChange,
  members,
  currentUserId,
}: {
  visibility: Visibility;
  sharedWith: string[];
  onChange: (v: { visibility: Visibility; shared_with: string[] }) => void;
  members: Member[];
  currentUserId: string;
}) {
  const others = members.filter((m) => m.id !== currentUserId);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-brand-900">Who can see this?</legend>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((o) => {
          const Icon = o.icon;
          const active = visibility === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange({ visibility: o.value, shared_with: sharedWith })}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-xs transition",
                active
                  ? "border-gold-500 bg-gold-50 font-semibold text-brand-900"
                  : "border-brand-100 bg-white text-slate-600 hover:border-brand-200",
              )}
              aria-pressed={active}
            >
              <Icon className={cn("h-4 w-4", active ? "text-gold-600" : "text-slate-400")} />
              {o.label}
              <span className="hidden text-[10px] font-normal text-slate-500 sm:block">{o.hint}</span>
            </button>
          );
        })}
      </div>
      {visibility === "selected" && (
        <div className="flex flex-wrap gap-2 rounded-xl bg-brand-50/60 p-2">
          {others.length === 0 && <p className="text-xs text-slate-500">No other family members yet.</p>}
          {others.map((m) => {
            const on = sharedWith.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  onChange({
                    visibility,
                    shared_with: on ? sharedWith.filter((id) => id !== m.id) : [...sharedWith, m.id],
                  })
                }
                className={cn(
                  "rounded-full border px-3 py-1 text-xs",
                  on ? "border-brand-700 bg-brand-700 text-white" : "border-brand-200 bg-white text-brand-800",
                )}
                aria-pressed={on}
              >
                {m.full_name}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

export function VisibilityBadge({ visibility }: { visibility: Visibility }) {
  const o = OPTIONS.find((x) => x.value === visibility)!;
  const Icon = o.icon;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500" title={o.hint}>
      <Icon className="h-3 w-3" /> {o.label}
    </span>
  );
}
