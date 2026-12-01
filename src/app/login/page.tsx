import { BrandBanner } from "@/components/brand/banner";
import { LoginForm } from "./login-form";

export const metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  inactive: "This account has been deactivated. Please contact the Admin.",
  link: "That link is invalid or has expired. Please request a new one.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <main className="bg-brand-gradient relative flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gold-400/15 blur-3xl" />
        <div className="absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <BrandBanner className="mb-6" />
        <div className="rounded-2xl border border-gold-400/40 bg-white p-6 shadow-2xl sm:p-8">
          <h1 className="mb-1 text-lg font-semibold text-brand-900">Welcome back</h1>
          <p className="mb-5 text-sm text-slate-500">Log in to your family account.</p>
          <LoginForm next={next} initialError={error ? ERRORS[error] : undefined} />
        </div>
        <p className="mt-6 text-center text-xs text-brand-200">
          Private family system · accounts are created by the family Admin
        </p>
      </div>
    </main>
  );
}
