import Link from "next/link";
import { translate } from "@/lib/i18n";
import { currentLocale } from "@/lib/locale-server";
import { listPolicies } from "@/lib/api";
import { storePreview } from "@/lib/store-mode";
import { SITE, formatPhone } from "@/lib/site";
import { Brand } from "@/components/layout/brand";
import { Icon } from "@/components/ui/icons";
import { NewsletterForm } from "@/components/layout/newsletter-form";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";

const SHOP_LINKS = [
  { href: "/products", key: "products" },
  { href: "/vendors", key: "nav_vendors" },
  { href: "/wholesale", key: "nav_wholesale" },
  { href: "/offers", key: "nav_offers" },
  { href: "/collections", key: "collections_title" },
] as const;

const SERVICE_LINKS = [
  { href: "/rfq", key: "nav_rfq" },
  { href: "/become-seller", key: "become_seller" },
  { href: "/account", key: "my_account" },
  { href: "/company", key: "company_account" },
  { href: "/cart", key: "cart" },
] as const;

/** Site footer.
 *
 * Policies come from the Store API, so the footer lists what the merchant
 * actually published and says so plainly when nothing has been published yet —
 * a hard-coded "Terms / Privacy / Returns" row would be a display-only section.
 */
export async function Footer() {
  const locale = await currentLocale();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const year = new Date().getFullYear();
  const { phone, email } = SITE.contact;
  const address = SITE.contact.address[locale];
  const hours = SITE.contact.hours[locale];

  let policies: { name: string; slug: string }[] = [];
  let policiesFailed = false;
  try {
    policies = (await listPolicies(locale)).data.map((policy) => ({ name: policy.name, slug: policy.slug }));
  } catch {
    policiesFailed = true;
  }

  const newsletterEnabled = !storePreview && process.env.NEXT_PUBLIC_NEWSLETTER_ENABLED === "true";

  return (
    <footer className="mt-12 bg-jade-950 pb-[calc(4rem+env(safe-area-inset-bottom))] text-white/85 lg:pb-0">
      <JsonLd data={organizationJsonLd(locale)} />
      <JsonLd data={websiteJsonLd(locale)} />

      <div className="shop-shell py-12">
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:gap-10 lg:grid-cols-12">
          {/* ------------------------------------------------------- about */}
          <div className="col-span-2 lg:col-span-4">
            <Brand inverse />
            <p className="mt-4 max-w-sm text-sm leading-7 text-white/75">{t("footer_tagline")}</p>

            {address || phone || email || hours ? (
              <dl className="mt-6 grid gap-3 text-sm">
                {address ? (
                  <div>
                    <dt className="flex items-center gap-2 text-2xs font-semibold text-white/70"><Icon name="pin" className="size-4 text-jade-400" />{t("footer_address_label")}</dt>
                    <dd className="ps-6 text-white">{address}</dd>
                  </div>
                ) : null}
                {phone ? (
                  <div>
                    <dt className="flex items-center gap-2 text-2xs font-semibold text-white/70"><Icon name="phone" className="size-4 text-jade-400" />{t("phone_label")}</dt>
                    <dd className="ps-6"><a href={`tel:${phone}`} dir="ltr" className="num text-white hover:underline">{formatPhone(locale, phone)}</a></dd>
                  </div>
                ) : null}
                {email ? (
                  <div>
                    <dt className="flex items-center gap-2 text-2xs font-semibold text-white/70"><Icon name="mail" className="size-4 text-jade-400" />{t("email")}</dt>
                    <dd className="ps-6"><a href={`mailto:${email}`} dir="ltr" className="text-white hover:underline">{email}</a></dd>
                  </div>
                ) : null}
                {hours ? (
                  <div>
                    <dt className="flex items-center gap-2 text-2xs font-semibold text-white/70"><Icon name="clock" className="size-4 text-jade-400" />{t("footer_hours_label")}</dt>
                    <dd className="ps-6 text-white">{hours}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>

          {/* ------------------------------------------------------- links */}
          <nav aria-label={t("footer_shop_title")} className="lg:col-span-2">
            <h2 className="text-sm font-bold text-white">{t("footer_shop_title")}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {SHOP_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/75 transition-colors hover:text-jade-300">{t(link.key)}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("footer_services_title")} className="lg:col-span-2">
            <h2 className="text-sm font-bold text-white">{t("footer_services_title")}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {SERVICE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/75 transition-colors hover:text-jade-300">{t(link.key)}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-2">
            <h2 className="text-sm font-bold text-white">{t("footer_policies_title")}</h2>
            {policies.length ? (
              <ul className="mt-4 space-y-2.5 text-sm">
                {policies.map((policy) => (
                  <li key={policy.slug}>
                    <Link href={`/policies/${policy.slug}`} className="text-white/75 transition-colors hover:text-jade-300">
                      {policy.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm leading-6 text-white/70">
                {policiesFailed ? t("backend_error") : t("footer_no_policies")}
              </p>
            )}
          </div>

          {/* -------------------------------------------------- newsletter */}
          <div className="lg:col-span-2">
            {newsletterEnabled ? (
              <>
                <h2 className="text-sm font-bold text-white">{t("newsletter_title")}</h2>
                <div className="mt-4"><NewsletterForm /></div>
              </>
            ) : (
              <>
                <h2 className="text-sm font-bold text-white">{t("footer_payment_title")}</h2>
                <p className="mt-4 flex items-start gap-2.5 text-sm leading-6 text-white/75">
                  <Icon name="wallet" className="mt-0.5 h-4 w-4 shrink-0 text-jade-400" />
                  {t("footer_payment_body")}
                </p>
              </>
            )}
          </div>
        </div>

        {/* ---------------------------------------------------- bottom bar */}
        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="num text-xs text-white/70">
            © {year} {SITE.name}. {t("rights")}
          </p>
          <a href="#store-top" className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold hover:underline">
            {t("footer_top")}<Icon name="chevronDown" className="size-4 rotate-180" />
          </a>
          <p className="flex items-center gap-2 text-xs text-white/70">
            <Icon name="shield" className="h-4 w-4 text-jade-500" />
            {t("made_in_afghanistan")}
          </p>
        </div>
      </div>
    </footer>
  );
}
