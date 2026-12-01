"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { updateProfileAction } from "./actions";

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Full name" htmlFor="full_name" required>
        <Input id="full_name" name="full_name" defaultValue={fullName} required maxLength={100} />
      </Field>
      <Field label="Phone" htmlFor="phone">
        <Input id="phone" name="phone" type="tel" defaultValue={phone} maxLength={30} />
      </Field>
      <FormError message={state?.ok === false ? state.error : undefined} />
      {state?.ok && <p className="text-sm text-emerald-700">Saved.</p>}
      <Button type="submit" loading={pending}>
        Save
      </Button>
    </form>
  );
}
