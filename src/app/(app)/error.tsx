"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";

/** Friendly fallback when a page fails to load (e.g. network or database hiccup). */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-brand-100 bg-white px-6 py-10 text-center">
      <span className="mb-3 rounded-full bg-red-50 p-3 text-red-600">
        <AlertTriangle className="h-6 w-6" />
      </span>
      <h1 className="text-lg font-semibold text-brand-900">Something went wrong</h1>
      <p className="mt-1 text-sm text-slate-600">
        This page couldn&apos;t load. Check your internet connection and try again.
      </p>
      <div className="mt-5 flex gap-2">
        <Button onClick={() => retry()}>
          <RotateCcw className="h-4 w-4" /> Try again
        </Button>
        <Link href="/" className={buttonClass("outline")}>
          Dashboard
        </Link>
      </div>
    </div>
  );
}
