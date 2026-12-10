import Link from "next/link";
import { translate, type Locale } from "@/lib/i18n";
import { Icon, type IconName } from "@/components/ui/icons";
import { SearchField } from "@/components/layout/search-field";

const TRUST: { key: "hero_trust_verified" | "hero_trust_wholesale" | "hero_trust_delivery" | "hero_trust_cod"; icon: IconName }[] = [
  { key: "hero_trust_verified", icon: "shield" },
  { key: "hero_trust_wholesale", icon: "package" },
  { key: "hero_trust_delivery", icon: "truck" },
  { key: "hero_trust_cod", icon: "wallet" },
];

/** Hero. The headline is the h1 the storefront is ranked on, and the trust row
 * states only capabilities that are actually implemented: seller approval,
 * variant-level quantity rules, seeded coverage of all 34 provinces, and the
 * cash-on-delivery payment method the backend registers.
 *
 * Printed rather than panelled: warm paper, an ink headline set large and
 * tight, one jade hairline carrying the eyebrow, and the search box sitting
 * directly on the page instead of inside a card. The photograph-free layout is
 * deliberate — the catalog below supplies the colour, and a hero image that
 * waits on the network would delay the h1. */
export function Hero({ locale }: { locale: Locale }) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <section className="relative overflow-hidden border-b border-line/80">
      {/* A single soft wash behind the headline; no grid, no glow, no gradient
          text — the paper is the design, so this only keeps it from reading flat. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(80rem 32rem at 85% -20%, #efe9db 0%, rgba(250,247,241,0) 70%)" }}
      />

      <div className="mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 sm:pb-14 sm:pt-20 lg:px-8 lg:pt-24">
        <div className="max-w-3xl">
          <p className="eyebrow flex items-center gap-2.5">
            <span aria-hidden="true" className="inline-block h-px w-8 bg-jade-600" />
            {t("site_name")}
          </p>

          <h1 className="mt-5 text-balance text-4xl font-extrabold leading-[1.12] tracking-tight text-ink sm:text-5xl lg:text-6xl">
            {t("hero_title")}
          </h1>
          <p className="mt-5 max-w-2xl text-pretty text-base leading-8 text-ink-soft sm:text-lg sm:leading-9">
            {t("hero_body")}
          </p>

          <div className="mt-8 max-w-xl">
            <SearchField />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/products"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-navy-800"
            >
              <Icon name="grid" className="h-4 w-4" />
              {t("shop_now")}
            </Link>
            <Link
              href="/rfq"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-white/70 px-6 text-sm font-semibold text-ink transition-colors hover:border-ink/30 hover:bg-white"
            >
              <Icon name="quote" className="h-4 w-4" />
              {t("request_quote")}
            </Link>
          </div>
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-8 sm:mt-16 lg:grid-cols-4">
          {TRUST.map((item) => (
            <li key={item.key} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-white text-jade-700">
                <Icon name={item.icon} className="h-4 w-4" />
              </span>
              <span className="text-sm font-medium leading-6 text-ink">{t(item.key)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
