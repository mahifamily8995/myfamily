import { cn } from "@/lib/utils";

/** Gold "V" emblem (vector, matches the VALVIYAZH logo). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-9 w-9", className)} aria-hidden>
      <defs>
        <linearGradient id="vz-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbe7a1" />
          <stop offset="45%" stopColor="#e6bd57" />
          <stop offset="100%" stopColor="#9a7020" />
        </linearGradient>
        <linearGradient id="vz-gold-2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f2d488" />
          <stop offset="100%" stopColor="#b8892a" />
        </linearGradient>
      </defs>
      {/* left stroke */}
      <path d="M6 12 C14 12 18 16 22 26 L31 50 L26 56 L14 26 C11 18 9 15 6 12 Z" fill="url(#vz-gold)" />
      {/* right stroke with swoosh */}
      <path
        d="M31 50 L44 18 C47 11 52 8 60 8 C53 11 50 15 47 22 L36 52 C34 56 31 57 26 56 Z"
        fill="url(#vz-gold-2)"
      />
      {/* sparkle */}
      <circle cx="58" cy="9" r="2.2" fill="#fff6d6" />
    </svg>
  );
}

/** Emblem + wordmark, for the app header/sidebar. */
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
  const mark = { sm: "h-7 w-7", md: "h-9 w-9", lg: "h-14 w-14" }[size];
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <BrandMark className={mark} />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display font-bold tracking-wider text-gold-gradient", text)}>
          VALVIYAZH
        </span>
        {showTagline && (
          <span className="mt-1 text-[0.7rem] tracking-wide text-gold-300/90">வாழ்வியல்</span>
        )}
      </span>
    </span>
  );
}
