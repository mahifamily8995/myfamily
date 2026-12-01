"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, Minus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { MODULE_UI } from "@/lib/modules";
import { cn, ROLE_LABELS } from "@/lib/utils";
import type { AppRole, ModuleKey } from "@/types/db";
import { savePermissionsAction } from "./actions";

export type Level = "none" | "view" | "edit";
export type AccessUser = { id: string; name: string; role: AppRole; is_active: boolean };
export type AccessModule = { key: ModuleKey; name: string };

const NEXT: Record<Level, Level> = { none: "view", view: "edit", edit: "none" };

function LevelChip({
  level,
  onClick,
  disabled,
  label,
}: {
  level: Level;
  onClick: () => void;
  disabled?: boolean;
  label: string;
}) {
  const styles: Record<Level, string> = {
    none: "border-slate-200 bg-white text-slate-400",
    view: "border-brand-200 bg-brand-50 text-brand-700",
    edit: "border-gold-400 bg-gold-gradient text-brand-900 font-semibold",
  };
  const Icon = level === "edit" ? Pencil : level === "view" ? Eye : Minus;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`${label}: ${level}. Tap to change.`}
      className={cn(
        "inline-flex h-8 w-[4.5rem] items-center justify-center gap-1 rounded-full border text-xs transition",
        "disabled:cursor-not-allowed disabled:opacity-60",
        styles[level],
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {level === "none" ? "None" : level === "view" ? "View" : "Edit"}
    </button>
  );
}

export function AccessGrid({
  users,
  modules,
  initial,
  compact = false,
}: {
  users: AccessUser[];
  modules: AccessModule[];
  initial: Record<string, Partial<Record<ModuleKey, Level>>>;
  compact?: boolean;
}) {
  const [grid, setGrid] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const editable = useMemo(() => users.filter((u) => u.role !== "admin"), [users]);

  function set(userId: string, key: ModuleKey, level: Level) {
    setGrid((g) => ({ ...g, [userId]: { ...g[userId], [key]: level } }));
    setDirty(true);
    setMessage(null);
  }

  function cycle(u: AccessUser, key: ModuleKey) {
    const cur = grid[u.id]?.[key] ?? "none";
    let next = NEXT[cur];
    if (u.role === "viewer" && next === "edit") next = "none";
    set(u.id, key, next);
  }

  function setRow(u: AccessUser, level: Level) {
    const lvl = u.role === "viewer" && level === "edit" ? "view" : level;
    setGrid((g) => ({
      ...g,
      [u.id]: Object.fromEntries(modules.map((m) => [m.key, lvl])),
    }));
    setDirty(true);
    setMessage(null);
  }

  function save() {
    setError(null);
    const rows = editable.flatMap((u) =>
      modules.map((m) => ({ user_id: u.id, module_key: m.key, level: grid[u.id]?.[m.key] ?? "none" })),
    );
    start(async () => {
      const res = await savePermissionsAction(rows);
      if (res.ok) {
        setDirty(false);
        setMessage(res.message ?? "Saved.");
        router.refresh();
      } else setError(res.error);
    });
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-brand-100 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-[9rem] border-b border-brand-100 bg-brand-50 px-3 py-2 text-left text-xs font-semibold tracking-wide text-brand-700 uppercase">
                {compact ? "Module" : "Family member"}
              </th>
              {compact
                ? users.map((u) => (
                    <th key={u.id} className="border-b border-brand-100 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700">
                      Access
                    </th>
                  ))
                : modules.map((m) => {
                    const Icon = MODULE_UI[m.key].icon;
                    return (
                      <th
                        key={m.key}
                        className="border-b border-brand-100 bg-brand-50 px-2 py-2 text-center text-[11px] font-semibold text-brand-700"
                      >
                        <Icon className="mx-auto mb-0.5 h-4 w-4 text-gold-600" />
                        {MODULE_UI[m.key].short}
                      </th>
                    );
                  })}
              {!compact && <th className="border-b border-brand-100 bg-brand-50 px-2 py-2 text-xs font-semibold text-brand-700">Quick set</th>}
            </tr>
          </thead>
          <tbody>
            {compact
              ? modules.map((m) => {
                  const u = users[0]!;
                  const Icon = MODULE_UI[m.key].icon;
                  return (
                    <tr key={m.key}>
                      <td className="sticky left-0 border-b border-brand-50 bg-white px-3 py-2">
                        <span className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-gold-600" /> {m.name}
                        </span>
                      </td>
                      <td className="border-b border-brand-50 px-3 py-2 text-center">
                        <LevelChip
                          level={u.role === "admin" ? "edit" : (grid[u.id]?.[m.key] ?? "none")}
                          disabled={u.role === "admin"}
                          onClick={() => cycle(u, m.key)}
                          label={m.name}
                        />
                      </td>
                    </tr>
                  );
                })
              : users.map((u) => (
                  <tr key={u.id} className={cn(!u.is_active && "opacity-50")}>
                    <td className="sticky left-0 z-10 border-b border-brand-50 bg-white px-3 py-2">
                      <p className="font-medium text-brand-950">{u.name}</p>
                      <p className="text-xs text-slate-500">
                        {ROLE_LABELS[u.role]}
                        {!u.is_active && " · deactivated"}
                      </p>
                    </td>
                    {u.role === "admin" ? (
                      <td colSpan={modules.length + 1} className="border-b border-brand-50 px-3 py-2 text-xs text-gold-700">
                        Admin — full access to everything
                      </td>
                    ) : (
                      <>
                        {modules.map((m) => (
                          <td key={m.key} className="border-b border-brand-50 px-1.5 py-2 text-center">
                            <LevelChip
                              level={grid[u.id]?.[m.key] ?? "none"}
                              onClick={() => cycle(u, m.key)}
                              label={`${u.name} – ${m.name}`}
                            />
                          </td>
                        ))}
                        <td className="border-b border-brand-50 px-2 py-2">
                          <div className="flex gap-1">
                            <button type="button" onClick={() => setRow(u, "none")} className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100">None</button>
                            <button type="button" onClick={() => setRow(u, "view")} className="rounded px-1.5 py-0.5 text-xs text-brand-700 hover:bg-brand-50">View</button>
                            {u.role !== "viewer" && (
                              <button type="button" onClick={() => setRow(u, "edit")} className="rounded px-1.5 py-0.5 text-xs text-gold-700 hover:bg-gold-50">Edit</button>
                            )}
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} loading={pending} disabled={!dirty || editable.length === 0}>
          Save access
        </Button>
        {dirty && <span className="text-sm text-gold-700">Unsaved changes</span>}
        {message && <span className="text-sm text-emerald-700">{message}</span>}
      </div>
      <FormError message={error} />
    </div>
  );
}
