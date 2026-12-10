import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** The one surface every panel, card and list row sits on.
 *
 * Warm hairline, soft lift, generous radius: a card should read as a sheet of
 * paper on the paper background rather than as a boxed widget. `tone="quiet"`
 * is for nested content (a card inside a card) where the lift would stack. */
export function Card({
  className, children, id, tone = "default", as: Tag = "div", "data-testid": testId,
}: {
  className?: string; children: ReactNode; id?: string; tone?: "default" | "quiet" | "warm";
  as?: "div" | "section" | "article" | "aside" | "li"; "data-testid"?: string;
}) {
  return (
    <Tag
      id={id}
      data-testid={testId}
      className={cx(
        "rounded-3xl border",
        tone === "default" && "border-line/90 bg-white shadow-card",
        tone === "quiet" && "border-line/70 bg-white/70",
        tone === "warm" && "surface-warm border-line/80 shadow-raised",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({ title, subtitle, action, className, eyebrow }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string; eyebrow?: ReactNode }) {
  return (
    <div className={cx("flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-5 py-4 sm:px-6", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        <h2 className="truncate text-base font-bold text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-sm text-ink-soft">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("p-5 sm:p-6", className)}>{children}</div>;
}

/** Footer strip of a card: separated by the same hairline as the header. */
export function CardFooter({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("border-t border-line/70 px-5 py-4 sm:px-6", className)}>{children}</div>;
}

/** A definition row used across panels and product specs. */
export function DataRow({ label, value, dir }: { label: ReactNode; value: ReactNode; dir?: "ltr" | "rtl" }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 py-2.5 text-sm last:border-0">
      <dt className="shrink-0 text-ink-soft">{label}</dt>
      <dd className={cx("min-w-0 text-end font-medium text-ink", dir === "ltr" && "ltr")} dir={dir}>{value}</dd>
    </div>
  );
}
