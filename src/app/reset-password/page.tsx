import Link from "next/link";
import { BrandBanner } from "@/components/brand/banner";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "./reset-form";

export const metadata = { title: "Set password" };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="bg-brand-gradient flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <BrandBanner className="mb-6" />
        <div className="rounded-2xl border border-gold-400/40 bg-white p-6 shadow-2xl sm:p-8">
          {user ? (
            <>
              <h1 className="mb-1 text-lg font-semibold text-brand-900">Set your password</h1>
              <p className="mb-5 text-sm text-slate-500">
                For <span className="font-medium text-brand-800">{user.email}</span>
              </p>
              <ResetPasswordForm />
            </>
          ) : (
            <>
              <h1 className="mb-2 text-lg font-semibold text-brand-900">Link expired</h1>
              <p className="mb-5 text-sm text-slate-600">
                This password link is invalid or has expired. Request a new one from the login page.
              </p>
              <Link href="/login" className="font-medium text-brand-600 hover:text-brand-800">
                Go to login →
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
