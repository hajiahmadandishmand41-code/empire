import { formatAmount } from "@/lib/currency";
import { discountPercent, percent } from "@/lib/numbers";
import type { Locale } from "@/lib/i18n";
import { cx } from "@/lib/cx";

/** Spree 6 money is a decimal string in major units. Never render it raw:
 * the locale decides digits, grouping and the currency sign. */
export function Price({
  amount, currency = "AFN", locale = "fa-AF", compareAt, showBadge = true, size = "md", className,
}: { amount: string | null | undefined; currency?: string; locale?: Locale; showBadge?: boolean; compareAt?: string | null; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const sizes = { sm: "text-sm", md: "text-base", lg: "text-xl", xl: "text-2xl sm:text-3xl" } as const;
  const discount = discountPercent(amount, compareAt);
  // Keep the listing compact for whole afghanis; carts and order summaries
  // always retain the full precision that the SDK displays.
  function display(value: typeof amount) {
    const money = formatAmount(value, currency, locale);
    if (locale === "fa-AF" && currency === "AFN" && value && /^\d+(?:\.0+)?$/.test(value)) {
      return money.replace(/٫۰۰(?=\s|$)/, "");
    }
    return money;
  }
  return (
    <span className={cx("inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cx("num font-extrabold text-jade-700", sizes[size])}>{display(amount)}</span>
      {compareAt && discount !== null ? (
        <>
          <span className={cx("num text-ink-soft line-through", size === "xl" ? "text-base" : "text-xs")}>{display(compareAt)}</span>
          {showBadge && discount > 0 ? <span className="num rounded-lg bg-sale px-2 py-1 text-xs font-bold text-white">−{percent(discount, locale)}</span> : null}
        </>
      ) : null}
    </span>
  );
}

export function PriceHint({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cx("text-xs text-ink-soft", className)}>{children}</span>;
}
