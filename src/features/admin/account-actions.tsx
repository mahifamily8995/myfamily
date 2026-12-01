"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Mail, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { resetPasswordAction, setUserActiveAction } from "./actions";

export function AccountActions({
  userId,
  name,
  isActive,
  isSelf,
}: {
  userId: string;
  name: string;
  isActive: boolean;
  isSelf: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function run(mode: "set" | "email") {
    setError(null);
    setMessage(null);
    start(async () => {
      const res = await resetPasswordAction({ id: userId, mode, password });
      if (res.ok) {
        setMessage(res.message ?? "Done.");
        setPassword("");
      } else setError(res.error);
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => { setOpen(true); setError(null); setMessage(null); }}>
        <KeyRound className="h-4 w-4" /> Reset password
      </Button>

      {!isSelf &&
        (isActive ? (
          <ConfirmButton
            action={() => setUserActiveAction(userId, false)}
            title={`Deactivate ${name}?`}
            message="They will be logged out and unable to sign in. Their data is kept, and you can re-activate them at any time."
            confirmLabel="Deactivate"
            variant="danger-outline"
            size="md"
          >
            <UserX className="h-4 w-4" /> Deactivate
          </ConfirmButton>
        ) : (
          <Button
            variant="brand"
            loading={pending}
            onClick={() =>
              start(async () => {
                const res = await setUserActiveAction(userId, true);
                if (!res.ok) setError(res.error);
                router.refresh();
              })
            }
          >
            <UserCheck className="h-4 w-4" /> Re-activate
          </Button>
        ))}

      <Modal open={open} onOpenChange={setOpen} title={`Reset password for ${name}`} size="sm">
        <div className="space-y-5">
          <div className="space-y-3">
            <Field label="Set a new password" htmlFor="new-pw" hint="At least 8 characters. Share it with them privately.">
              <Input
                id="new-pw"
                type="text"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
              />
            </Field>
            <Button onClick={() => run("set")} loading={pending} disabled={password.length < 8}>
              Set password
            </Button>
          </div>
          <div className="border-t border-brand-100 pt-4">
            <p className="mb-2 text-sm text-slate-600">Or email them a link to choose their own password.</p>
            <Button variant="outline" onClick={() => run("email")} loading={pending}>
              <Mail className="h-4 w-4" /> Send reset email
            </Button>
          </div>
          <FormError message={error} />
          {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
        </div>
      </Modal>
      {!open && <FormError message={error} />}
    </div>
  );
}
