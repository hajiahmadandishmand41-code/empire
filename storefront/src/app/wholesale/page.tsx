import Link from "next/link";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { Card, DataRow } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { ShopCover } from "@/components/ui/shop-cover";
import { formatCount } from "@/lib/numbers";
import { EmptyState } from "@/components/ui/states";
import { Icon, type IconName } from "@/components/ui/icons";
import { Pagination, pageNumber } from "@/components/ui/pagination";
import { ProductGrid } from "@/components/product/product-grid";
import { JsonLd, absoluteUrl, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator } from "@/lib/i18n";
import { SITE } from "@/lib/site";
import { SpreeApiError, listCollectionProducts, uniqueProducts, type Product } from "@/lib/api";

/** Optional curated collection. Wholesale is a programme, not only a product
 * set, so this page still renders its full explanation when the collection is
 * absent — the grid is a bonus, never the page. */
const WHOLESALE_COLLECTION = process.env.EMPIRE_WHOLESALE_COLLECTION || "wholesale";

export async function generateMetadata() {
  const locale = await currentLocale();
  const t = translator(locale);
  return buildMetadata({ locale, title: t("meta_wholesale_title"), description: t("meta_wholesale_description"), path: "/wholesale" });
}

/** Wholesale / B2B programme page.
 *
 * Every rule described here is a field the Store API actually returns per
 * variant — `minimum_order_quantity`, `order_multiple`, `units_per_carton`,
 * `purchase_unit` — and each product card and product page enforces them. No
 * volume-discount ladder is claimed: the Store API exposes no price list or tier
 * endpoint (those live only under `/api/v3/admin/price_lists`), so inventing one
 * here would publish prices the checkout would not honour.
 */
export default async function WholesalePage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const page = pageNumber((await searchParams).page);
  const locale = await currentLocale();
  const t = translator(locale);

  let products: Product[] = [];
  let pages = 1;
  let failed = false;
  try {
    const result = await listCollectionProducts(WHOLESALE_COLLECTION, 12, locale, page);
    products = uniqueProducts(result.data);
    pages = result.meta.pages;
  } catch (cause) {
    // Not publishing this optional collection is different from an outage.
    failed = !(cause instanceof SpreeApiError && cause.status === 404);
  }

  const pillars: { icon: IconName; title: string; body: string }[] = [
    { icon: "package", title: t("wholesale_pillar_moq_title"), body: t("wholesale_pillar_moq_body") },
    { icon: "grid", title: t("wholesale_pillar_carton_title"), body: t("wholesale_pillar_carton_body") },
    { icon: "quote", title: t("wholesale_pillar_rfq_title"), body: t("wholesale_pillar_rfq_body") },
    { icon: "wallet", title: t("wholesale_pillar_payment_title"), body: t("wholesale_pillar_payment_body") },
    { icon: "truck", title: t("wholesale_pillar_shipping_title"), body: t("wholesale_pillar_shipping_body") },
    { icon: "building", title: t("wholesale_pillar_company_title"), body: t("wholesale_pillar_company_body") },
  ];

  const steps: string[] = [t("wholesale_step_1"), t("wholesale_step_2"), t("wholesale_step_3"), t("wholesale_step_4")];
  const crumbs = [{ label: t("home"), href: "/" }, { label: t("wholesale_title") }];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Service",
        name: t("wholesale_title"),
        description: t("meta_wholesale_description"),
        url: absoluteUrl("/wholesale"),
        provider: { "@type": "Organization", name: SITE.name, url: absoluteUrl("/") },
        areaServed: { "@type": "Country", name: "Afghanistan" },
      }} />

      <div className="shop-shell pt-5 sm:pt-7">
        <Breadcrumbs items={crumbs} className="mb-5" />
        <ShopCover title={t("wholesale_title")} image="/shop/harvest.webp" body={t("wholesale_subtitle")}>
          <ButtonLink href="/rfq" variant="onDark" iconStart={<Icon name="quote" />}>{t("rfq_banner_cta")}</ButtonLink>
          <Link href="/products" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/50 px-4 text-sm font-bold text-white hover:bg-white/10">
            <Icon name="grid" className="size-4" />{t("catalog_title")}
          </Link>
        </ShopCover>

        {/* ------------------------------------------------- curated products */}
        <section aria-labelledby="wholesale-products" className="mb-10">
          <h2 id="wholesale-products" className="mb-4 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            {t("wholesale_products_title")}
          </h2>
          {failed ? (
            <EmptyState icon="alert" title={t("error_title")} message={t("error_body")} actionHref="/wholesale" actionLabel={t("retry")} />
          ) : products.length ? (
            <>
              <ProductGrid products={products} heading="h3" />
              <Pagination page={page} totalPages={pages} base="/wholesale" locale={locale}
                prevLabel={t("pagination_prev")} nextLabel={t("pagination_next")} />
            </>
          ) : (
            <EmptyState
              icon="package"
              title={t("wholesale_products_empty")}
              message={t("wholesale_products_empty_body")}
              actionHref="/rfq"
              actionLabel={t("rfq_banner_cta")}
              secondaryHref="/products"
              secondaryLabel={t("catalog_title")}
            />
          )}
        </section>

        {/* ---------------------------------------------------------- pillars */}
        <section aria-labelledby="wholesale-pillars" className="mb-12">
          <h2 id="wholesale-pillars" className="mb-5 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            {t("wholesale_pillars_title")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pillars.map((pillar) => (
              <Card key={pillar.title} className="p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-jade-50">
                  <Icon name={pillar.icon} className="h-5 w-5 text-jade-800" />
                </span>
                <h3 className="mt-3 text-base font-bold text-ink">{pillar.title}</h3>
                <p className="mt-1.5 text-sm leading-7 text-ink-soft">{pillar.body}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ steps */}
        <section aria-labelledby="wholesale-steps" className="mb-12 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
          <Card>
            <h2 id="wholesale-steps" className="border-b border-line/60 px-5 py-4 text-lg font-extrabold tracking-tight text-ink">
              {t("wholesale_how_title")}
            </h2>
            <ol className="space-y-5 px-5 py-5">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-4">
                  <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-jade-700 text-sm font-bold text-white">
                    {formatCount(index + 1, locale)}
                  </span>
                  <p className="pt-1 text-sm leading-7 text-gray-700">{step}</p>
                </li>
              ))}
            </ol>
            <div className="border-t border-line/60 px-5 py-4">
              <Link href="/rfq" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-jade-700 px-5 text-sm font-bold text-white transition-colors hover:bg-jade-800">
                <Icon name="quote" className="h-4 w-4" />
                {t("nav_rfq")}
              </Link>
            </div>
          </Card>

          <Card>
            <h2 className="border-b border-line/60 px-4 py-3 text-sm font-bold text-ink">{t("wholesale_rules_title")}</h2>
            <dl className="px-4 py-2">
              <DataRow label={t("wholesale_rule_moq")} value={t("wholesale_rule_moq_value")} />
              <DataRow label={t("wholesale_rule_multiple")} value={t("wholesale_rule_multiple_value")} />
              <DataRow label={t("wholesale_rule_carton")} value={t("wholesale_rule_carton_value")} />
              <DataRow label={t("wholesale_rule_payment")} value={t("wholesale_rule_payment_value")} />
            </dl>
            <p className="border-t border-line/60 px-4 py-3 text-xs leading-6 text-ink-soft">{t("wholesale_rules_note")}</p>
          </Card>
        </section>
      </div>
    </>
  );
}
