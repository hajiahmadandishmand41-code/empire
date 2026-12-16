import type { MetadataRoute } from "next";
import { listCategories, listCollections, listPolicies, listProducts, listSellers, productImage, uniqueProducts, type Product } from "@/lib/api";
import { storePreview } from "@/lib/store-mode";
import { absoluteUrl } from "@/lib/seo";

/** The Store caps a page at 100. Bound the crawl to five pages, retaining
 * the URLs already found if a later page fails. */
async function latestProducts(): Promise<Product[]> {
  const records: Product[] = [];
  for (let page = 1; page <= 5; page++) {
    const result = await listProducts({ limit: 100, sort: "-available_on", page }).catch(() => null);
    if (!result?.data.length) break;
    records.push(...result.data);
    if (page >= result.meta.pages) break;
  }
  return uniqueProducts(records);
}

/** Sitemap built from the live catalog.
 *
 * Every URL here is a real, indexable page backed by store data. A backend
 * outage yields a partial sitemap rather than a 500: search engines keep the
 * previously discovered URLs instead of seeing the whole site fail.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (storePreview) return [];
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/products"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/vendors"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/wholesale"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/offers"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/collections"), lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/rfq"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/become-seller"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/policies"), lastModified: now, changeFrequency: "yearly", priority: 0.4 },
  ];

  const [categories, collections, policies, products, sellers] = await Promise.all([
    listCategories(100).then((page) => page.data).catch(() => []),
    listCollections(100).then((page) => page.data).catch(() => []),
    listPolicies().then((page) => page.data).catch(() => []),
    latestProducts(),
    listSellers({ limit: 100 }).then((page) => page.data).catch(() => []),
  ]);

  return [
    ...staticRoutes,
    ...categories.map((category) => ({
      url: absoluteUrl(`/products?category=${encodeURIComponent(category.id)}`),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...products.map((product) => {
      const image = productImage(product, "hero");
      return {
        url: absoluteUrl(`/products/${product.slug}`),
        lastModified: product.available_on ? new Date(product.available_on) : now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
        images: image ? [absoluteUrl(image)] : undefined,
      };
    }),
    ...collections.map((collection) => ({
      url: absoluteUrl(`/collections/${collection.permalink}`),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    // Policies are indexable legal content and the footer links every one.
    ...policies.map((policy) => ({
      url: absoluteUrl(`/policies/${policy.slug}`),
      lastModified: policy.updated_at ? new Date(policy.updated_at) : now,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    ...sellers.map((seller) => ({
      url: absoluteUrl(`/vendors/${seller.slug || seller.id}`),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
