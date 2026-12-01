import Link from "next/link";
import { BrandMark } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <main className="bg-brand-gradient flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <BrandMark className="h-16 w-16" />
      <p className="font-display text-gold-gradient mt-4 text-5xl font-bold">404</p>
      <h1 className="mt-2 text-lg font-semibold text-white">This page doesn&apos;t exist</h1>
      <p className="mt-1 max-w-sm text-sm text-brand-100">
        It may have been deleted, or you may not have access to it.
      </p>
      <Link href="/" className={buttonClass("primary", "md", "mt-6")}>
        Back to dashboard
      </Link>
    </main>
  );
}
