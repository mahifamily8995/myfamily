import Image from "next/image";
import { cn } from "@/lib/utils";

/** VALVIYAZH app mark — vector gold "V" with orbit and sparkle (crisp at any size). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex h-9 w-9 shrink-0 drop-shadow-[0_2px_6px_rgba(10,3,24,0.45)]", className)}>
      <Image src="/brand/valviyazh-mark.svg" alt="" width={512} height={512} className="h-full w-full" priority unoptimized />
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
