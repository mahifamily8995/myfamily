import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const variants = {
  primary:
    "bg-gold-gradient text-brand-900 shadow-sm hover:brightness-105 focus-visible:ring-gold-400 font-semibold",
  brand: "bg-brand-800 text-white hover:bg-brand-700 focus-visible:ring-brand-400",
  outline:
    "border border-brand-200 bg-white text-brand-800 hover:bg-brand-50 focus-visible:ring-brand-400",
  ghost: "text-brand-800 hover:bg-brand-50 focus-visible:ring-brand-400",
  danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-400",
  "danger-outline":
    "border border-red-200 bg-white text-red-700 hover:bg-red-50 focus-visible:ring-red-400",
} as const;

const sizes = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-base gap-2",
  icon: "h-9 w-9 justify-center",
} as const;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, disabled, children, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap transition",
        "focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none",
        "disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

/** Same styles as Button, for <Link> / <a>. */
export function buttonClass(
  variant: keyof typeof variants = "primary",
  size: keyof typeof sizes = "md",
  className?: string,
) {
  return cn(
    "inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap transition",
    "focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none",
    variants[variant],
    sizes[size],
    className,
  );
}
