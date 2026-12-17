import { ShopCover } from "@/components/ui/shop-cover";
import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/states";
import { Pagination, pageNumber } from "@/components/ui/pagination";
import { ProductGrid } from "@/components/product/product-grid";
import { JsonLd, absoluteUrl, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator } from "@/lib/i18n";
import { formatCount } from "@/lib/numbers";
import { SITE } from "@/lib/site";
import { SpreeApiError, getCollection, listCollectionProducts, sameOriginMedia, uniqueProducts, type Collection, type Product } from "@/lib/api";

const PAGE_SIZE = 24;

export async function generateMetadata({ params }: { params: Promise<{ permalink: string }> }) {
  const { permalink } = await params;
  const locale = await currentLocale();
  const t = translator(locale);
  try {
    const collection = await getCollection(permalink, locale);
    return buildMetadata({
      locale,
      title: collection.name,
      description: collection.description || t("meta_collection_title"),
      path: `/collections/${collection.permalink}`,
      image: sameOriginMedia(collection.image_url || collection.square_image_url),
    });
  } catch {
    return buildMetadata({ locale, title: t("meta_collection_title"), path: `/collections/${permalink}`, noIndex: true });
  }
}

/** Collection landing page: a merchant-curated set of products. */
export default async function CollectionPage({ params, searchParams }: { params: Promise<{ permalink: string }>; searchParams: Promise<{ page?: string | string[] }> }) {
  const [{ permalink }, query] = await Promise.all([params, searchParams]);
  const locale = await currentLocale();
  const t = translator(locale);
  const page = pageNumber(query.page);

  let collection: Collection | null = null;
  let failed = false;
  try {
    collection = await getCollection(permalink, locale);
  } catch (cause) {
    // A backend outage must not be reported as "this collection does not exist".
    if (cause instanceof SpreeApiError && cause.status === 404) notFound();
    failed = true;
  }
  if (!failed && !collection) notFound();

  let products: Product[] = [];
  let total = 0;
  let pages = 1;
  if (collection) {
    try {
      const result = await listCollectionProducts(collection.id, PAGE_SIZE, locale, page);
      products = uniqueProducts(result.data);
      total = result.meta.count;
      pages = result.meta.pages;
    } catch {
      failed = true;
    }
  }

  const image = collection ? sameOriginMedia(collection.image_url || collection.square_image_url) : null;
  const crumbs = [
    { label: t("home"), href: "/" },
    { label: t("collections_title"), href: "/collections" },
    { label: collection?.name ?? permalink },
  ];

  return (
    <div className="shop-shell pt-5 sm:pt-7">
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      {collection ? (
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: collection.name,
          description: collection.description || undefined,
          url: absoluteUrl(`/collections/${collection.permalink}`),
          image: image ? absoluteUrl(image) : undefined,
        }} />
      ) : null}
      <Breadcrumbs items={crumbs} className="mb-5" />

      <ShopCover title={collection?.name ?? permalink} image={image} body={collection?.description}>
        {!failed ? <span className="text-sm font-bold">{t("results_count", { count: formatCount(total, locale) })}</span> : null}
      </ShopCover>

      {failed ? (
        <EmptyState icon="alert" title={t("error_title")} message={t("error_body")} actionHref={`/collections/${permalink}`} actionLabel={t("error_action")} />
      ) : products.length === 0 ? (
        <EmptyState
          icon="package"
          title={t("collections_empty")}
          message={t("collections_empty_body")}
          actionHref="/products"
          actionLabel={t("catalog_title")}
          secondaryHref="/"
          secondaryLabel={t("home")}
        />
      ) : (
        <>
          <ProductGrid products={products} />
          <Pagination
            page={page}
            totalPages={pages}
            locale={locale}
            base={`/collections/${collection?.permalink ?? permalink}`}
            prevLabel={t("pagination_prev")}
            nextLabel={t("pagination_next")}
          />
        </>
      )}
    </div>
  );
}
