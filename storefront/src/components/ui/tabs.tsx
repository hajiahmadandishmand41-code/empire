"use client";

import { useId, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";

export type TabItem = { id: string; label: string; content: ReactNode; badge?: ReactNode };

export function Tabs({ items, initial = 0, className }: { items: TabItem[]; initial?: number; className?: string }) {
  const base = useId();
  const [active, setActive] = useState(Math.min(initial, items.length - 1));
  const current = items[active];
  if (!current) return null;
  return (
    <div className={className}>
      <div role="tablist" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
        {items.map((item, index) => (
          <button
            key={item.id}
            role="tab"
            id={`${base}-${item.id}`}
            type="button"
            aria-selected={index === active}
            aria-controls={`${base}-panel-${item.id}`}
            onClick={() => setActive(index)}
            className={cx(
              "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
              index === active ? "border-jade-700 text-ink" : "border-transparent text-ink-soft hover:border-line hover:text-ink",
            )}
          >
            {item.label}
            {item.badge}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel-${current.id}`} aria-labelledby={`${base}-${current.id}`} className="pt-5">
        {current.content}
      </div>
    </div>
  );
}
