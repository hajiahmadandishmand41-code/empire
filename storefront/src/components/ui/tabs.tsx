"use client";

import { useId, useState, type ReactNode } from "react";
import { useLocale } from "@/components/locale-provider";
import { cx } from "@/lib/cx";

export type TabItem = { id: string; label: string; content: ReactNode; badge?: ReactNode };

export function Tabs({ items, initial = 0, className }: { items: TabItem[]; initial?: number; className?: string }) {
  const { locale } = useLocale();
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
            aria-controls={active === index ? `${base}-panel-${item.id}` : undefined}
            tabIndex={active === index ? 0 : -1}
            onKeyDown={(event) => {
              const dir = locale === "en" ? 1 : -1;
              const next = event.key === "ArrowLeft" ? index - dir : event.key === "ArrowRight" ? index + dir
                : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : null;
              if (next === null) return;
              event.preventDefault();
              const target = (next + items.length) % items.length;
              setActive(target);
              document.getElementById(`${base}-${items[target].id}`)?.focus();
            }}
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
      <div role="tabpanel" id={`${base}-panel-${current.id}`} aria-labelledby={`${base}-${current.id}`} tabIndex={0} className="rounded-md pt-5">
        {current.content}
      </div>
    </div>
  );
}
