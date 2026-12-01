"use client";

import { useActionState, useState } from "react";
import { Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { forgotPasswordAction, loginAction } from "./actions";

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [loginState, login, loggingIn] = useActionState(loginAction, undefined);
  const [forgotState, forgot, sending] = useActionState(forgotPasswordAction, undefined);

  if (mode === "forgot") {
    return (
      <form action={forgot} className="space-y-4">
        <p className="text-sm text-slate-600">
          Enter your email and we&apos;ll send you a link to set a new password.
        </p>
        <Field label="Email" htmlFor="forgot-email">
          <Input id="forgot-email" name="email" type="email" autoComplete="email" required />
        </Field>
        <FormError message={forgotState?.error} />
        {forgotState?.message && (
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{forgotState.message}</p>
        )}
        <Button type="submit" className="w-full" size="lg" loading={sending}>
          Send reset link
        </Button>
        <button
          type="button"
          onClick={() => setMode("login")}
          className="w-full text-center text-sm text-brand-600 hover:text-brand-800"
        >
          ← Back to login
        </button>
      </form>
    );
  }

  return (
    <form action={login} className="space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <Field label="Email" htmlFor="email">
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-400" />
          <Input id="email" name="email" type="email" autoComplete="email" required className="pl-9" />
        </div>
      </Field>
      <Field label="Password" htmlFor="password">
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-400" />
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="pl-9"
          />
        </div>
      </Field>
      <FormError message={loginState?.error ?? initialError} />
      <Button type="submit" className="w-full" size="lg" loading={loggingIn}>
        Log in
      </Button>
      <button
        type="button"
        onClick={() => setMode("forgot")}
        className="w-full text-center text-sm text-brand-600 hover:text-brand-800"
      >
        Forgot password?
      </button>
    </form>
  );
}
