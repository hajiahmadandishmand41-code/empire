import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** A single figure with its label — balances, request counts, daily takings.
 *
 * Deliberately not a chart: every number a panel shows is one that was asked
 * for, so it is labelled and set in tabular figures rather than plotted. */
export function Stat({
  label, value, hint, tone = "default", className, footer,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "accent" | "dark";
  className?: string;
  footer?: ReactNode;
}) {
  return (
    <div
      className={cx(
        "rounded-3xl border p-5",
        tone === "default" && "border-line/90 bg-white shadow-card",
        tone === "accent" && "border-jade-200 bg-jade-50/70",
        tone === "dark" && "border-ink bg-ink text-white",
        className,
      )}
    >
      <p className={cx("text-2xs font-semibold uppercase tracking-[0.14em]", tone === "dark" ? "text-white/60" : "text-ink-soft")}>{label}</p>
      <p className={cx("num mt-2 text-2xl font-bold tracking-tight", tone === "dark" ? "text-white" : "text-ink")}>{value}</p>
      {hint ? <p className={cx("mt-1 text-xs", tone === "dark" ? "text-white/60" : "text-ink-soft")}>{hint}</p> : null}
      {footer ? <div className="mt-4 border-t border-current/10 pt-3">{footer}</div> : null}
    </div>
  );
}

/** A row of stats that stays legible from 320px up. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", className)}>{children}</div>;
}
