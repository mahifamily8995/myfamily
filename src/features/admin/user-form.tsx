"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormGrid, Input, Select } from "@/components/ui/form";
import { RELATIONSHIP_LABELS, ROLE_LABELS } from "@/lib/utils";
import type { AppRole, Relationship } from "@/types/db";
import { createUserAction, updateUserAction } from "./actions";

type Values = {
  id?: string;
  full_name: string;
  email: string;
  relationship: Relationship;
  role: AppRole;
  phone: string;
};

export function UserForm({ initial, isSelf }: { initial?: Values; isSelf?: boolean }) {
  const editing = !!initial?.id;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [method, setMethod] = useState<"password" | "invite">("password");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError(null);
    setMessage(null);
    start(async () => {
      if (editing) {
        const res = await updateUserAction({
          id: initial!.id!,
          full_name: fd.full_name ?? "",
          relationship: fd.relationship as Relationship,
          role: fd.role as AppRole,
          phone: fd.phone,
        });
        if (res.ok) {
          setMessage(res.message ?? "Saved.");
          router.refresh();
        } else setError(res.error);
      } else {
        const res = await createUserAction({
          full_name: fd.full_name ?? "",
          email: fd.email ?? "",
          relationship: fd.relationship as Relationship,
          role: fd.role as AppRole,
          phone: fd.phone,
          method,
          password: fd.password,
        });
        if (res.ok && res.data) {
          router.push(`/admin/users/${res.data.id}?created=${method}`);
        } else if (!res.ok) {
          setError(res.error);
          setFieldErrors(res.fieldErrors ?? {});
        }
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Full name" htmlFor="full_name" required error={fieldErrors.full_name?.[0]}>
          <Input id="full_name" name="full_name" defaultValue={initial?.full_name} required maxLength={100} />
        </Field>
        <Field label="Email" htmlFor="email" required error={fieldErrors.email?.[0]}>
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={initial?.email}
            required
            disabled={editing}
          />
        </Field>
        <Field label="Relationship" htmlFor="relationship">
          <Select id="relationship" name="relationship" defaultValue={initial?.relationship ?? "other"}>
            {Object.entries(RELATIONSHIP_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Role"
          htmlFor="role"
          hint={isSelf ? "Make someone else Admin before changing your own role." : undefined}
        >
          <Select id="role" name="role" defaultValue={initial?.role ?? "member"}>
            {Object.entries(ROLE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Phone" htmlFor="phone">
          <Input id="phone" name="phone" type="tel" defaultValue={initial?.phone} maxLength={30} />
        </Field>
      </FormGrid>

      {!editing && (
        <fieldset className="space-y-3 rounded-xl border border-brand-100 bg-brand-50/40 p-4">
          <legend className="px-1 text-sm font-medium text-brand-900">How will they log in?</legend>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name="method_radio"
              checked={method === "password"}
              onChange={() => setMethod("password")}
              className="mt-0.5 accent-brand-700"
            />
            <span>
              <strong>Set an initial password</strong> — share it with them; they can change it in My
              Profile.
            </span>
          </label>
          {method === "password" && (
            <Field label="Initial password" htmlFor="password" hint="At least 8 characters" error={fieldErrors.password?.[0]}>
              <Input id="password" name="password" type="text" minLength={8} autoComplete="off" required />
            </Field>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name="method_radio"
              checked={method === "invite"}
              onChange={() => setMethod("invite")}
              className="mt-0.5 accent-brand-700"
            />
            <span>
              <strong>Send an email invitation</strong> — they click the link and choose their own
              password. (Needs email set up in Supabase.)
            </span>
          </label>
        </fieldset>
      )}

      <FormError message={error} />
      {message && <p className="text-sm text-emerald-700">{message}</p>}
      <Button type="submit" loading={pending}>
        {editing ? "Save changes" : method === "invite" ? "Create & send invite" : "Create account"}
      </Button>
    </form>
  );
}
