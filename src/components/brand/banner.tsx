import Image from "next/image";
import { cn } from "@/lib/utils";

/** Official VALVIYAZH banner (login / set-password screens). */
export function BrandBanner({ className }: { className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl shadow-2xl ring-1 ring-gold-400/50", className)}>
      <Image
        src="/brand/valviyazh-banner.png"
        alt="VALVIYAZH — வாழ்வியல் — Your Life. Your Family. Your Future."
        width={655}
        height={164}
        priority
        className="h-auto w-full"
      />
    </div>
  );
}
