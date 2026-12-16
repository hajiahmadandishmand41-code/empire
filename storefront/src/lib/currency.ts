import { formatMoney } from "@spree/sdk";
import { translate } from "@/lib/i18n";

/** Spree 6 money is a decimal string in major units, never integer cents. */
export function formatAmount(amount: string | null | undefined, currency = "AFN", locale = "fa-AF"): string {
  if (amount == null || amount === "") return "—";
  const formatted = formatMoney(amount, currency, locale) || "—";
  // The Afghani sign (U+060B) is missing in many Arabic fonts. Spell out
  // the local name without changing the SDK's precision or digit grouping.
  if (locale === "fa-AF" && currency === "AFN" && formatted.includes("؋")) {
    return `\u200f${formatted.replace(/؋\s*/, "")}\u00a0${translate(locale, "currency_afn")}`;
  }
  return formatted;
}
export function formatPrice(amount: string | null | undefined, locale = "fa-AF"): string {
  return formatAmount(amount, "AFN", locale);
}
