import Image from "next/image";
import { Icon } from "@/components/ui/icons";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/states";
import { Pagination, pageNumber } from "@/components/ui/pagination";
import { ProductGrid } from "@/components/product/product-grid";
import { JsonLd, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator } from "@/lib/i18n";
import { formatCount } from "@/lib/numbers";
import { SITE } from "@/lib/site";
import { SpreeApiError, listCollectionProducts, productImage, uniqueProducts, type Product } from "@/lib/api";

const PAGE_SIZE = 24;

/** Which curated collection backs this page. A merchant puts discounted
 * products into a collection; the storefront does not guess at discounts,
 * because the Store API exposes no `on_sale` filter — `compare_at_amount` is a
 * display field, not a queryable one. */
const OFFERS_COLLECTION = process.env.EMPIRE_OFFERS_COLLECTION || "offers";

export async function generateMetadata() {
  const locale = await currentLocale();
  const t = translator(locale);
  return buildMetadata({ locale, title: t("meta_offers_title"), description: t("offers_subtitle"), path: "/offers" });
}

/** Current offers.
 *
 * Counts and pagination come from the API, so the page never claims more offers
 * than the store actually has. When the merchant has not curated an offers
 * collection yet this renders an honest empty state instead of filling the grid
 * with products that are not discounted.
 */
export default async function OffersPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const params = await searchParams;
  const locale = await currentLocale();
  const t = translator(locale);
  const page = pageNumber(params.page);

  let products: Product[] = [];
  let total = 0;
  let pages = 1;
  let failed = false;
  try {
    const result = await listCollectionProducts(OFFERS_COLLECTION, PAGE_SIZE, locale, page);
    products = uniqueProducts(result.data);
    total = result.meta.count;
    pages = result.meta.pages;
  } catch (cause) {
    // Not publishing this optional collection is different from an outage.
    failed = !(cause instanceof SpreeApiError && cause.status === 404);
  }

  const artwork = products.map((item) => productImage(item)).filter((src): src is string => !!src).slice(0, 3);
  const crumbs = [{ label: t("home"), href: "/" }, { label: t("offers_title") }];

  return (
    <div className="shop-shell pt-5 sm:pt-7">
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <Breadcrumbs items={crumbs} className="mb-5" />

      <header className="relative isolate mb-7 flex min-h-36 items-center justify-between gap-4 overflow-hidden rounded-2xl bg-[#ffefe6] px-5 py-6 text-[#672615] sm:min-h-44 sm:rounded-3xl sm:px-10 lg:px-14">
        <span aria-hidden="true" className="absolute inset-y-0 end-0 -z-10 w-1/2 bg-[url('/shop/weave-line.svg')] opacity-25 [mask-image:linear-gradient(to_left,black,transparent)] rtl:-scale-x-100" />
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
            <Icon name="bolt" className="size-7 shrink-0 fill-[#f47931] text-[#f47931] sm:size-9" />{t("offers_title")}
          </h1>
          <p className="mt-2 text-sm leading-7 sm:text-base">{t("offers_subtitle")}</p>
          {!failed && total > 0 ? <p className="mt-2 text-sm font-bold">{t("results_count", { count: formatCount(total, locale) })}</p> : null}
        </div>
        <div className="hidden -space-x-4 sm:flex" aria-hidden="true">
          {artwork.map((src, i) => (
            <span key={i} className="relative block size-24 overflow-hidden rounded-full border-4 border-[#ffefe6] bg-white lg:size-32">
              <Image src={src} fill alt="" sizes="128px" className="object-contain p-2" />
            </span>
          ))}
        </div>
      </header>

      {failed ? (
        <EmptyState icon="alert" title={t("error_title")} message={t("error_body")} actionHref="/offers" actionLabel={t("error_action")} />
      ) : products.length === 0 ? (
        <EmptyState
          icon="tag"
          title={t("offers_empty")}
          message={t("offers_empty_body")}
          actionHref="/products"
          actionLabel={t("catalog_title")}
          secondaryHref="/rfq"
          secondaryLabel={t("nav_rfq")}
        />
      ) : (
        <>
          <ProductGrid products={products} />
          <Pagination
            page={page}
            totalPages={pages}
            locale={locale}
            base="/offers"
            prevLabel={t("pagination_prev")}
            nextLabel={t("pagination_next")}
          />
        </>
      )}
    </div>
  );
}
