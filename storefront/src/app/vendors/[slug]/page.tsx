import { formatCount } from "@/lib/numbers";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { Pagination, pageNumber } from "@/components/ui/pagination";
import { ProductGrid } from "@/components/product/product-grid";
import { Icon } from "@/components/ui/icons";
import { JsonLd, absoluteUrl, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator } from "@/lib/i18n";
import { SITE } from "@/lib/site";
import { SpreeApiError, getSeller, listProducts, sameOriginMedia, uniqueProducts, type Product, type Seller } from "@/lib/api";

const PAGE_SIZE = 12;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await currentLocale();
  const t = translator(locale);
  try {
    const seller = await getSeller(slug, locale);
    return buildMetadata({
      locale,
      title: seller.name,
      description: seller.about?.slice(0, 160) || t("meta_vendors_description"),
      path: `/vendors/${seller.slug || seller.id}`,
      image: sameOriginMedia(seller.cover_photo_url || seller.logo_url),
    });
  } catch {
    return buildMetadata({ locale, title: t("vendor_not_found"), path: `/vendors/${slug}`, noIndex: true });
  }
}

/** Seller storefront.
 *
 * Only data the API is willing to publish is shown. `GET /store/sellers/{id}`
 * 404s for a seller who is not currently selling, and `custom_fields` contains
 * only what the seller marked storefront-visible, so private company details
 * never reach this page even if they exist in the database.
 */
export default async function VendorPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string | string[] }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const locale = await currentLocale();
  const t = translator(locale);
  const page = pageNumber(query.page);

  let seller: Seller;
  try {
    seller = await getSeller(slug, locale);
  } catch (cause) {
    if (cause instanceof SpreeApiError && cause.status === 404) notFound();
    throw cause;
  }

  let products: Product[] = [];
  let total = 0;
  let pages = 1;
  let failed = false;
  try {
    // `seller_id` is a documented filter attribute, so this needs no backend
    // change and no client-side filtering of an unrelated page of results.
    const result = await listProducts({ seller: seller.id, page, limit: PAGE_SIZE, sort: "best_selling", expand: "variants,seller" }, { locale });
    products = uniqueProducts(result.data);
    total = result.meta.count;
    pages = result.meta.pages;
  } catch {
    failed = true;
  }

  const cover = sameOriginMedia(seller.cover_photo_url);
  const logo = sameOriginMedia(seller.square_logo_url || seller.logo_url);
  const fields = seller.custom_fields ?? [];
  const policies = seller.policies ?? [];
  const crumbs = [
    { label: t("home"), href: "/" },
    { label: t("vendors_title"), href: "/vendors" },
    { label: seller.name },
  ];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Organization",
        name: seller.name,
        url: absoluteUrl(`/vendors/${seller.slug || seller.id}`),
        description: seller.about || undefined,
        logo: logo ? absoluteUrl(logo) : undefined,
        image: cover ? absoluteUrl(cover) : undefined,
      }} />

      {/* ------------------------------------------------------- cover + head */}
      <div className="shop-shell relative mt-5 h-40 overflow-hidden rounded-2xl bg-jade-950 sm:mt-7 sm:h-56 sm:rounded-3xl">
        {cover ? (
          <Image src={cover} alt={t("vendor_cover_alt")} fill loading="eager" sizes="100vw" className="object-cover object-[center_58%]" />
        ) : (
          <span aria-hidden="true" className="absolute inset-0 bg-[url('/shop/weave-line.svg')] opacity-25" />
        )}
        <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-jade-950/70 to-transparent" />
      </div>

      <div className="shop-shell">
        <div className="relative mx-3 -mt-12 sm:mx-6 sm:-mt-14">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:p-6">
              <span className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-paper-deep shadow-raised sm:h-24 sm:w-24">
                {logo ? (
                  <Image src={logo} alt={t("vendor_logo_alt")} fill sizes="96px" className="object-cover" />
                ) : (
                  <Icon name="store" className="h-9 w-9 text-jade-700" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{seller.name}</h1>
                  <Badge tone="jade" icon={<Icon name="shield" className="h-3 w-3" />}>{t("vendor_verified_note")}</Badge>
                </div>
                {seller.about ? (
                  <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-7 text-ink-soft">{seller.about}</p>
                ) : null}
                {!failed ? <p className="mt-3 text-sm text-ink-soft">{t("results_count", { count: formatCount(total, locale) })}</p> : null}
              </div>

              <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                <Link
                  href={`/products?seller=${encodeURIComponent(seller.id)}`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-jade-700 px-4 text-sm font-bold text-white transition-colors hover:bg-jade-800"
                >
                  <Icon name="grid" className="h-4 w-4" />
                  {t("vendor_products_title")}
                </Link>
              </div>
            </div>
          </Card>
        </div>

        <Breadcrumbs items={crumbs} className="mt-5" />

        <div className="mt-6 grid gap-8 pb-12 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          {/* ------------------------------------------------------ products */}
          <section aria-labelledby="vendor-products">
            <h2 id="vendor-products" className="mb-4 text-lg font-extrabold tracking-tight text-ink">
              {t("vendor_products_title")}
            </h2>
            {failed ? (
              <EmptyState icon="alert" title={t("error_title")} message={t("error_body")} actionHref={`/vendors/${seller.slug || seller.id}`} actionLabel={t("retry")} />
            ) : products.length ? (
              <>
                <ProductGrid products={products} heading="h3" />
                <Pagination
                  page={page}
                  totalPages={pages}
                  locale={locale}
                  base={`/vendors/${seller.slug || seller.id}`}
                  prevLabel={t("pagination_prev")}
                  nextLabel={t("pagination_next")}
                />
              </>
            ) : (
              <EmptyState
                icon="package"
                title={t("vendor_products_empty")}
                actionHref="/vendors"
                actionLabel={t("view_all_vendors")}
                secondaryHref="/products"
                secondaryLabel={t("catalog_title")}
              />
            )}
          </section>

          {/* ------------------------------------------- company info + terms */}
          <aside className="space-y-4 lg:sticky lg:top-36">
            {fields.length ? (
              <Card>
                <h2 className="flex items-center gap-2 border-b border-line/60 px-4 py-3 text-sm font-bold text-ink">
                  <Icon name="building" className="h-4 w-4 text-jade-700" />
                  {t("company_title")}
                </h2>
                <dl className="space-y-0 px-4 py-2 text-sm">
                  {fields.map((field) => (
                    <div key={field.key} className="flex items-start justify-between gap-4 border-b border-line/60 py-2.5 last:border-0">
                      <dt className="shrink-0 text-ink-soft">{field.label || field.key}</dt>
                      <dd
                        className="min-w-0 text-end font-medium text-ink"
                        // A code, registration number or phone stays LTR inside
                        // Dari copy; prose follows the page direction.
                        dir={field.field_type === "number" || !/[\u0600-\u06FF]/.test(String(field.value ?? "")) ? "ltr" : undefined}
                      >
                        {formatFieldValue(field.value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Card>
            ) : null}

            {policies.length ? (
              <Card>
                <h2 className="flex items-center gap-2 border-b border-line/60 px-4 py-3 text-sm font-bold text-ink">
                  <Icon name="shield" className="h-4 w-4 text-jade-700" />
                  {t("vendor_policies_title")}
                </h2>
                <div className="space-y-4 px-4 py-3">
                  {policies.map((policy) => (
                    <div key={policy.id}>
                      <h3 className="text-sm font-bold text-ink">{policy.name}</h3>
                      {policy.body ? (
                        /** Seller-authored HTML is not injected; the plain-text
                         * body carries the same terms without an XSS path. */
                        <p className="mt-1 whitespace-pre-line text-xs leading-6 text-ink-soft">{policy.body}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            <Card>
              <h2 className="flex items-center gap-2 border-b border-line/60 px-4 py-3 text-sm font-bold text-ink">
                <Icon name="truck" className="h-4 w-4 text-jade-700" />
                {t("shipping_title")}
              </h2>
              <p className="px-4 py-3 text-xs leading-6 text-ink-soft">{t("shipping_body")}</p>
              <p className="border-t border-line/60 px-4 py-3 text-xs leading-6 text-ink-soft">{t("footer_payment_body")}</p>
            </Card>
          </aside>
        </div>
      </div>
    </>
  );
}

/** Renders a custom field from its real typed value instead of stringifying an
 * object into "[object Object]". */
function formatFieldValue(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "boolean") return value ? "✓" : "—";
  if (typeof value === "number" || typeof value === "string") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => (item && typeof item === "object" ? String((item as Record<string, unknown>).label ?? (item as Record<string, unknown>).name ?? "") : String(item)))
      .filter(Boolean)
      .join("، ") || "—";
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const text = record.label ?? record.name ?? record.value;
    return text == null ? "—" : String(text);
  }
  return "—";
}
