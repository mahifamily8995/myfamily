import Image from "next/image";
import { cn } from "@/lib/utils";

/** Gold "V" emblem, cut from the official VALVIYAZH banner. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 overflow-hidden rounded-xl ring-1 ring-gold-400/60",
        className,
      )}
    >
      <Image src="/brand/valviyazh-mark.png" alt="" width={160} height={160} className="h-full w-full object-cover" priority />
    </span>
  );
}

/** Emblem + wordmark, for the app header/sidebar (on the purple background). */
export function Logo({
  className,
  showTagline = false,
  size = "md",
}: {
  className?: string;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const text = { sm: "text-base", md: "text-lg", lg: "text-3xl" }[size];
  const mark = { sm: "h-8 w-8", md: "h-10 w-10", lg: "h-14 w-14" }[size];
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark className={mark} />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-gold-gradient font-bold tracking-wider", text)}>VALVIYAZH</span>
        {showTagline && <span className="mt-1 text-[0.7rem] tracking-wide text-gold-300/90">வாழ்வியல்</span>}
      </span>
    </span>
  );
}
