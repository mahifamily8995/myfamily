"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { BrandMark } from "./logo";

export const BANNER_SRC = "/brand/valviyazh-banner.png";

/**
 * Brand banner for the login screen. Shows the official logo artwork from
 * /public/brand/valviyazh-banner.png; falls back to the vector version if the
 * file has not been added yet.
 */
export function BrandBanner({ className }: { className?: string }) {
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");

  return (
    <div className={cn("relative", className)}>
      {state !== "missing" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={BANNER_SRC}
          alt="VALVIYAZH — வாழ்வியல் — Your Life. Your Family. Your Future."
          className={cn(
            "h-auto w-full rounded-2xl shadow-2xl ring-1 ring-gold-400/40",
            state === "loading" && "invisible absolute",
          )}
          onLoad={() => setState("ok")}
          onError={() => setState("missing")}
        />
      )}
      {state !== "ok" && (
        <div className="flex flex-col items-center px-4 py-6 text-center">
          <div className="flex items-center gap-3">
            <BrandMark className="h-16 w-16 drop-shadow-[0_0_12px_rgba(230,189,87,0.45)]" />
            <div className="text-left">
              <p className="font-display text-gold-gradient text-3xl font-bold tracking-wider sm:text-4xl">
                VALVIYAZH
              </p>
              <p className="text-center text-sm text-gold-300">— வாழ்வியல் —</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-brand-100 italic">Your Life. Your Family. Your Future.</p>
        </div>
      )}
    </div>
  );
}
