import type { ReactNode } from "react";
import Link from "next/link";
import { cx } from "@/lib/cx";

/** Header for a working page (staff panels, seller desk, account sub-pages).
 *
 * One shape for every panel: an eyebrow, a display title, the sentence that
 * explains what the screen is for, the actions that belong to it, and — where a
 * panel has siblings — a row of quiet links between them. Pages that used to
 * each invent their own heading now read as one product.
 */
export function PageHeader({
  eyebrow, title, description, actions, navigation, className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  navigation?: { href: string; label: string; current?: boolean }[];
  className?: string;
}) {
  return (
    <header className={cx("space-y-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
          <h1 className="display-title text-3xl sm:text-4xl">{title}</h1>
          {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {navigation?.length ? (
        <nav aria-label={typeof title === "string" ? title : undefined} className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              className={cx(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                item.current
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-white text-ink-soft hover:border-ink/30 hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
