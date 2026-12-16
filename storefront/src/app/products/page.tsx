import { FilterPanel } from "@/components/catalog/filter-panel";
import { ProductGrid } from "@/components/product/product-grid";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/states";
import { Pagination, pageNumber } from "@/components/ui/pagination";
import { JsonLd, absoluteUrl, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { formatCount, latinDigits } from "@/lib/numbers";
import { SITE } from "@/lib/site";
import { translator } from "@/lib/i18n";
import { getCategory, getSeller, listProductFilters, listProducts, uniqueProducts, type ProductSort } from "@/lib/api";

const PAGE_SIZE = 24;
const SORTS: ProductSort[] = ["price", "-price", "best_selling", "name", "-name", "-available_on", "available_on"];

type Query = Record<string, string | string[] | undefined>;

function one(params: Query, key: string): string | undefined {
  const value = params[key];
  const text = Array.isArray(value) ? value[0] : value;
  const trimmed = text?.trim();
  return trimmed ? trimmed : undefined;
}

function many(params: Query, key: string): string[] {
  const value = params[key];
  return (Array.isArray(value) ? value : value ? [value] : []).map((item) => item.trim()).filter(Boolean);
}

/** Refinement params are stripped from the canonical URL. Sort order, a price
 * window and an availability toggle do not create a distinct page worth
 * indexing; without this, every combination multiplies the crawl surface and
 * splits ranking signals across near-duplicate URLs. `category` and `page` are
 * kept because a category landing page and each paginated page are real,
 * distinct content. */
function canonicalFor(params: Query): string {
  const query = new URLSearchParams();
  const category = one(params, "category");
  if (category) query.set("category", category);
  const seller = one(params, "seller");
  if (seller) query.set("seller", seller);
  const page = pageNumber(params.page);
  if (page > 1) query.set("page", String(page));
  const suffix = query.size ? `?${query.toString()}` : "";
  return absoluteUrl(`/products${suffix}`);
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const locale = await currentLocale();
  const t = translator(locale);
  const search = one(params, "q");
  const categoryId = one(params, "category");

  let title = t("meta_products_title");
  let description = t("meta_products_description");
  if (categoryId) {
    try {
      const category = await getCategory(categoryId, locale);
      title = category.meta_title || category.name;
      description = category.meta_description || `${t("meta_category_title")}: ${category.name}`;
    } catch { /* fall back to the generic catalog metadata */ }
  }

  return {
    ...buildMetadata({
      locale, title, description, path: "/products",
      // Internal search results are thin, unbounded content: crawlable but not
      // indexable.
      noIndex: Boolean(search),
    }),
    alternates: { canonical: canonicalFor(params) },
  };
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const locale = await currentLocale();
  const t = translator(locale);

  const search = one(params, "q");
  const categoryId = one(params, "category");
  const sellerId = one(params, "seller");
  const requestedSort = one(params, "sort") as ProductSort | undefined;
  const sort = requestedSort && SORTS.includes(requestedSort) ? requestedSort : undefined;
  const page = pageNumber(params.page);
  const min = latinDigits(one(params, "min") ?? "") || undefined;
  const max = latinDigits(one(params, "max") ?? "") || undefined;
  const inStock = one(params, "stock") === "1";
  const optionValues = many(params, "ov");

  // A missing facet or breadcrumb should never take the product grid down.
  const [result, filters, category, seller] = await Promise.all([
    listProducts({
      page, limit: PAGE_SIZE, search, sort, category: categoryId, seller: sellerId,
      priceGte: min, priceLte: max, inStock, optionValues, expand: "variants,seller",
    }, { locale }).catch(() => null),
    listProductFilters({ category: categoryId, seller: sellerId, search }, locale).catch(() => null),
    categoryId ? getCategory(categoryId, locale).catch(() => null) : null,
    sellerId ? getSeller(sellerId, locale).catch(() => null) : null,
  ]);
  const categoryName = category?.name;
  const products = uniqueProducts(result?.data ?? []);
  const total = result?.meta.count ?? 0;
  const pages = result?.meta.pages ?? 1;
  const failed = !result;

  const crumbs = [
    { label: t("home"), href: "/" },
    { label: t("catalog_title"), href: categoryName || search || sellerId ? "/products" : undefined },
    ...(categoryName ? [{ label: categoryName }] : []),
  ];

  const heading = search
    ? `${t("search_submit")}: ${search}`
    : categoryName ?? seller?.name ?? (sellerId ? t("vendor_products_title") :
      sort === "best_selling" ? t("bestsellers_title") : sort === "-available_on" ? t("new_arrivals_title") : t("catalog_title"));

  return (
    <div className="shop-shell pt-5 sm:pt-7">
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <Breadcrumbs items={crumbs} className="mb-5" />

      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)] xl:gap-6">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 lg:col-start-1 lg:col-end-3 lg:row-start-1 lg:me-80">
          <h1 className="shop-title min-w-0">{heading}</h1>
          {result ? <p className="text-sm text-ink-soft" role="status">{t("results_count", { count: formatCount(total, locale) })}</p> : null}
        </div>
        <FilterPanel key={JSON.stringify(params)} filters={filters} params={params} categoryName={categoryName} sellerName={seller?.name} />
        <div className="min-w-0 lg:col-start-2">
          {failed ? (
            <EmptyState icon="alert" title={t("error_title")} message={t("error_body")} actionHref="/products" actionLabel={t("error_action")} />
          ) : products.length === 0 ? (
            <EmptyState
              icon="search"
              title={t("no_results_title")}
              message={t("no_results_body")}
              actionHref="/products"
              actionLabel={t("no_results_action")}
              secondaryHref="/rfq"
              secondaryLabel={t("rfq_banner_cta")}
            />
          ) : (
            <>
              <ProductGrid products={products} eagerCount={8} />
              <Pagination
                page={page}
                totalPages={pages}
                locale={locale}
                base="/products"
                searchParams={params}
                prevLabel={t("pagination_prev")}
                nextLabel={t("pagination_next")}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
