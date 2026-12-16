import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { formatCount, latinDigits } from "@/lib/numbers";
import { translate, type Locale } from "@/lib/i18n";
import { cx } from "@/lib/cx";

/** Accept either keyboard and keep invalid page numbers out of API requests. */
export function pageNumber(value?: string | string[]) {
  const digits = latinDigits((Array.isArray(value) ? value[0] : value)?.trim() || "");
  const page = Number(digits);
  return /^\d+$/.test(digits) && Number.isSafeInteger(page) && page > 0 ? page : 1;
}

/** Builds the href for a page number, preserving every other query param. */
export function pageHref(searchParams: Record<string, string | string[] | undefined>, page: number, base: string) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (!value || key === "page") continue;
    for (const entry of Array.isArray(value) ? value : [value]) query.append(key, entry);
  }
  if (page > 1) query.set("page", String(page));
  const suffix = query.size ? `?${query.toString()}` : "";
  return `${base}${suffix}`;
}

export function Pagination({
  page, totalPages, searchParams = {}, base, prevLabel, nextLabel, locale = "fa-AF",
}: { page: number; totalPages: number; searchParams?: Record<string, string | string[] | undefined>; base: string; prevLabel: string; nextLabel: string; locale?: Locale }) {
  if (totalPages <= 1) return null;
  const window: number[] = [];
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, from + 4);
  for (let value = from; value <= to; value += 1) window.push(value);

  const item = "flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-colors";
  return (
    <nav aria-label={translate(locale, "pagination_label")} className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={pageHref(searchParams, page - 1, base)} className={cx(item, "border-line bg-white text-ink hover:border-jade-700 hover:bg-paper-deep")} rel="prev">
          <Icon name="chevronStart" className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only sm:ms-1">{prevLabel}</span>
        </Link>
      ) : null}
      {from > 1 ? (
        <Link href={pageHref(searchParams, 1, base)} className={cx(item, "border-line bg-white text-ink hover:border-jade-700 hover:bg-paper-deep")}>
          <span className="num">{formatCount(1, locale)}</span>
        </Link>
      ) : null}
      {from > 2 ? <span className="px-1 text-ink-soft/70">…</span> : null}
      {window.map((value) => (
        <Link
          key={value}
          href={pageHref(searchParams, value, base)}
          aria-current={value === page ? "page" : undefined}
          className={cx(item, value === page ? "border-jade-700 bg-jade-700 text-white" : "border-line bg-white text-ink hover:bg-paper-deep")}
        >
          <span className="num">{formatCount(value, locale)}</span>
        </Link>
      ))}
      {to < totalPages - 1 ? <span className="px-1 text-ink-soft/70">…</span> : null}
      {to < totalPages ? <Link href={pageHref(searchParams, totalPages, base)} className={cx(item, "border-line bg-white text-ink hover:bg-paper-deep")}><span className="num">{formatCount(totalPages, locale)}</span></Link> : null}
      {page < totalPages ? (
        <Link href={pageHref(searchParams, page + 1, base)} className={cx(item, "border-line bg-white text-ink hover:border-jade-700 hover:bg-paper-deep")} rel="next">
          <span className="sr-only sm:not-sr-only sm:me-1">{nextLabel}</span>
          <Icon name="chevronEnd" className="h-4 w-4" />
        </Link>
      ) : null}
    </nav>
  );
}
