import { Hero } from "@/components/home/hero";
import { CategoryRail } from "@/components/home/category-rail";
import { CollectionBanners } from "@/components/home/collection-banners";
import { ProductSection } from "@/components/home/product-section";
import { SellerSection } from "@/components/home/seller-section";
import { RfqBanner } from "@/components/home/rfq-banner";
import { Benefits } from "@/components/home/benefits";
import { ErrorNotice } from "@/components/error-notice";
import { currentLocale } from "@/lib/locale-server";
import { buildMetadata } from "@/lib/seo";
import { translate } from "@/lib/i18n";
import {
  isOnOffer, isWholesale, listCollectionProducts, listCollections, listProducts,
  listRootCategories, listSellers,
  type Category, type Collection, type Product, type Seller,
} from "@/lib/api";

export async function generateMetadata() {
  const locale = await currentLocale();
  return buildMetadata({
    locale,
    title: translate(locale, "meta_home_title"),
    description: translate(locale, "meta_home_description"),
    path: "/",
    image: "/shop/weave.webp",
  });
}

type Settled<T> = { value: T; failed: boolean };

/** Resolves to a fallback instead of rejecting, so one unavailable endpoint
 * removes its own section rather than taking the whole home page down.
 *
 * The `failed` flag is kept because "this store has no products yet" and "the
 * catalog could not be reached" need different UI. The first is a normal state
 * and must not be reported as an error. */
async function settle<T>(promise: Promise<T>, fallback: T): Promise<Settled<T>> {
  try { return { value: await promise, failed: false }; } catch { return { value: fallback, failed: true }; }
}

export default async function Home() {
  const locale = await currentLocale();

  const [categories, collections, pool, bestSellers, newArrivals, sellers] = await Promise.all([
    settle(listRootCategories(32, locale), [] as Category[]),
    settle(listCollections(12, locale).then((page) => page.data), [] as Collection[]),
    // One wider sample with variants expanded, from which the offer and
    // wholesale rails are derived. Both are computed from real price and
    // quantity-rule fields returned by the API, never hand-written.
    settle(listProducts({ limit: 32, expand: "variants,seller" }, { locale }).then((page) => page.data), [] as Product[]),
    settle(listProducts({ sort: "best_selling", limit: 12, expand: "variants,seller" }, { locale }).then((page) => page.data), [] as Product[]),
    settle(listProducts({ sort: "-available_on", limit: 12, expand: "variants,seller" }, { locale }).then((page) => page.data), [] as Product[]),
    settle(listSellers({ limit: 4 }, locale).then((page) => page.data), [] as Seller[]),
  ]);

  const published = collections.value.filter((collection) => collection.products_count !== 0);
  const campaigns = published.map((collection) => collection.permalink);
  const offersKey = process.env.EMPIRE_OFFERS_COLLECTION || "offers";
  const tradeKey = process.env.EMPIRE_WHOLESALE_COLLECTION || "wholesale";
  const editorial = published.filter((collection) => ![offersKey, tradeKey].includes(collection.permalink));
  const featured = editorial.find((collection) => !["crafts", "digital", "harvest"].includes(collection.permalink));
  const selection = featured
    ? (await settle(listCollectionProducts(featured.id, 10, locale).then((page) => page.data), [] as Product[])).value
    : [];

  // Deduplicate in displayed order, reserving only what we actually show.
  const seen = new Set<string>();
  const take = (list: Product[], limit = 10) => {
    const shelf: Product[] = [];
    for (const product of list) {
      if (seen.has(product.id)) continue;
      seen.add(product.id);
      shelf.push(product);
      if (shelf.length === limit) break;
    }
    return shelf;
  };
  const offers = take(pool.value.filter(isOnOffer));
  const featuredProducts = take(selection);
  const best = take(bestSellers.value);
  const fresh = take(newArrivals.value);
  const wholesale = take(pool.value.filter(isWholesale));
  const more = take(pool.value);
  const catalogUnreachable = pool.failed && bestSellers.failed && newArrivals.failed;
  const offerCollection = campaigns.includes(offersKey);
  const promos = editorial.filter((collection) => collection.permalink !== "crafts").slice(0, 2);

  return (
    <div className="shop-shell pt-4 sm:pt-5">
      <Hero permalinks={campaigns} />
      <div className="mt-5 space-y-6 sm:mt-7 sm:space-y-8">
        <CategoryRail categories={categories.value.slice(0, 10)} locale={locale} />
        {catalogUnreachable ? <ErrorNotice message="backend_error" /> : null}
        <ProductSection id="home-offers" products={offers} titleKey="offers_title" icon="bolt"
          href={offerCollection ? "/offers" : "/products"} linkLabel={offerCollection ? "view_all" : "catalog_title"} />
        {featured ? <ProductSection id="home-featured" products={featuredProducts} titleKey="featured_products" icon="sparkles" href={`/collections/${featured.permalink}`} /> : null}
        <CollectionBanners collections={promos} locale={locale} />
        <ProductSection id="home-bestsellers" products={best} titleKey="bestsellers_title" icon="trending" href="/products?sort=best_selling" />
        <ProductSection id="home-new" products={fresh} titleKey="new_arrivals_title" icon="sparkles" href="/products?sort=-available_on" />
        <RfqBanner locale={locale} />
        <ProductSection id="home-wholesale" products={wholesale} titleKey="wholesale_title" icon="package" href="/wholesale" />
        <ProductSection id="home-more" products={more} titleKey="products" icon="grid" href="/products" />
        <SellerSection sellers={sellers.value} locale={locale} />
        <Benefits locale={locale} />
      </div>
    </div>
  );
}
