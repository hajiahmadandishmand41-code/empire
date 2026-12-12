import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cx } from "@/lib/cx";

export type ButtonVariant = "primary" | "accent" | "outline" | "ghost" | "danger" | "onDark";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-ink text-white hover:bg-navy-800 active:bg-navy-950 disabled:bg-ink/40",
  accent: "bg-jade-700 text-white hover:bg-jade-600 active:bg-jade-800 disabled:bg-jade-700/40",
  outline: "border border-line bg-white text-ink hover:border-ink/30 hover:bg-paper-deep/50 disabled:text-ink-soft/50",
  ghost: "text-ink hover:bg-paper-deep/60 active:bg-paper-deep disabled:text-ink-soft/50",
  danger: "border border-red-200 bg-white text-red-700 hover:border-red-300 hover:bg-red-50 disabled:text-red-300",
  onDark: "bg-white text-ink hover:bg-paper active:bg-paper-deep disabled:bg-white/40",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 gap-1.5 px-3.5 text-sm",
  md: "h-11 gap-2 px-5 text-sm",
  lg: "h-12 gap-2 px-6 text-base",
};

/* Pill actions on warm paper: the shape is the only ornament a button needs,
   and a full radius reads as "precise" rather than "boxed" at this type size. */
const BASE =
  "inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-colors duration-150 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/25 focus-visible:ring-offset-2 focus-visible:ring-offset-paper " +
  "disabled:cursor-not-allowed disabled:opacity-70 select-none";

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cx(BASE, VARIANTS[variant], SIZES[size], className);
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  busy?: boolean;
  busyLabel?: string;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
};

/** One visual language for every action, whether it is a <button> or a link. */
export function Button({
  variant = "primary", size = "md", block, busy, busyLabel, iconStart, iconEnd,
  className, children, disabled, type = "button", ...rest
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={buttonClasses(variant, size, cx(block && "w-full", className))}
      {...rest}
    >
      {busy ? <Spinner /> : iconStart}
      <span>{busy && busyLabel ? busyLabel : children}</span>
      {!busy && iconEnd}
    </button>
  );
}

export function ButtonLink({
  href, variant = "primary", size = "md", block, className, children, iconStart, iconEnd,
  ...rest
}: {
  href: string; variant?: ButtonVariant; size?: ButtonSize; block?: boolean; className?: string;
  children: ReactNode; iconStart?: ReactNode; iconEnd?: ReactNode;
} & Omit<React.ComponentProps<typeof Link>, "href" | "className" | "children">) {
  return (
    <Link href={href} className={buttonClasses(variant, size, cx(block && "w-full", className))} {...rest}>
      {iconStart}
      <span>{children}</span>
      {iconEnd}
    </Link>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx(className, "animate-spin")} aria-hidden="true" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
