"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";

/** A <select> that stores its value in the URL (?param=value). */
export function QuerySelect({
  param,
  value,
  options,
  allLabel,
  className,
  ariaLabel,
}: {
  param: string;
  value: string;
  options: { value: string; label: string }[];
  allLabel?: string;
  className?: string;
  ariaLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Select
      aria-label={ariaLabel}
      value={value}
      className={cn("h-9 w-auto min-w-[8rem]", className)}
      onChange={(e) => {
        const p = new URLSearchParams(params.toString());
        if (e.target.value) p.set(param, e.target.value);
        else p.delete(param);
        router.push(`${pathname}?${p.toString()}`);
      }}
    >
      {allLabel && <option value="">{allLabel}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}
