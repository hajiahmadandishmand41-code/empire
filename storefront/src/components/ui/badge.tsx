import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type BadgeTone = "navy" | "jade" | "saffron" | "red" | "gray" | "outline" | "gold";

const TONES: Record<BadgeTone, string> = {
  navy: "bg-navy-100 text-ink",
  jade: "bg-jade-100 text-jade-800",
  saffron: "bg-saffron-100 text-saffron-700",
  gold: "border border-saffron-400/50 bg-saffron-50 text-saffron-700",
  red: "bg-red-100 text-red-700",
  gray: "bg-paper-deep text-ink-soft",
  outline: "border border-line bg-white text-ink-soft",
};

export function Badge({ tone = "gray", className, children, icon }: { tone?: BadgeTone; className?: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-2xs font-semibold whitespace-nowrap", TONES[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

/** Status pill whose tone comes from the value, so every panel reads the same. */
export function StatusBadge({ status, labels, tones }: { status: string; labels: Record<string, string>; tones: Record<string, BadgeTone> }) {
  return <Badge tone={tones[status] ?? "gray"}>{labels[status] ?? status}</Badge>;
}
