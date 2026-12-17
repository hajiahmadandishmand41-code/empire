/** Empire site constants.
 *
 * Contact details live here rather than in the message catalog: an email
 * address or a phone number is data, not copy, and translating it only creates
 * a way to get it wrong. Never advertise placeholder contact details in
 * the footer, policies or search results.
 */
import type { Locale } from "@/lib/i18n";

const supportPhone = process.env.STOREFRONT_SUPPORT_PHONE?.trim();
const supportEmail = process.env.STOREFRONT_SUPPORT_EMAIL?.trim();

export const SITE = {
  name: "Empire",
  /** Public origin, used for canonical URLs, the sitemap and JSON-LD. */
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001",
  defaultLocale: "fa-AF" as Locale,
  locales: ["fa-AF", "en"] as Locale[],
  defaultCurrency: "AFN",
  defaultCountry: "AF",
  contact: {
    email: supportEmail && /^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(supportEmail) ? supportEmail : undefined,
    phone: supportPhone && /^\+93\d{9}$/.test(supportPhone) ? supportPhone : undefined,
    address: { "fa-AF": process.env.STOREFRONT_ADDRESS_FA, en: process.env.STOREFRONT_ADDRESS_EN },
    hours: { "fa-AF": process.env.STOREFRONT_HOURS_FA, en: process.env.STOREFRONT_HOURS_EN },
  },
  /** Afghanistan mobile prefixes, for client-side validation only. The server
   * remains the authority — see docs/AFGHANISTAN-LOCALIZATION.md. */
  phonePattern: /^(\+93|0093|93|0)?7\d{8}$/,
  social: [] as { label: string; href: string }[],
} as const;

/** Localised, LTR-isolated phone display: +۹۳ ۷۰۰ ۰۰۰ ۰۰۰ / +93 700 000 000 */
export function formatPhone(locale: Locale, value: string): string {
  const grouped = value.replace(/^(\+93)(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");
  return locale === "fa-AF" ? grouped.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : grouped;
}

/** Accepts +93…, 0093…, 93… and local 07…; rejects everything else. */
export function isValidAfghanPhone(value: string): boolean {
  return SITE.phonePattern.test(value.replace(/[\s\-()]/g, ""));
}

export function normalizeAfghanPhone(value: string): string {
  const digits = value.replace(/[^\d]/g, "");
  if (digits.startsWith("0093")) return `+93${digits.slice(4)}`;
  if (digits.startsWith("93")) return `+${digits}`;
  if (digits.startsWith("0")) return `+93${digits.slice(1)}`;
  return `+93${digits}`;
}
