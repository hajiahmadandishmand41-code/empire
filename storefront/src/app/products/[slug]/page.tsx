import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductDetail } from "./ProductDetail";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { Card, DataRow } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { SectionHeading } from "@/components/ui/section-heading";
import { ProductSection } from "@/components/home/product-section";
import { Icon } from "@/components/ui/icons";
import { JsonLd, absoluteUrl, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator, type Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/numbers";
import { SITE } from "@/lib/site";
import { SpreeApiError, buyBoxVariant, getProduct, listProducts, productImage, uniqueProducts, type CustomField, type Product } from "@/lib/api";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await currentLocale();
  const t = translator(locale);

  let product: Product;
  try {
    product = await getProduct(slug, undefined, locale);
  } catch (cause) {
    // A missing product is a real 404; any other failure is a server error and
    // must not be reported to the shopper as "this product does not exist".
    if (cause instanceof SpreeApiError && cause.status === 404) notFound();
    throw cause;
  }

  const category = product.categories?.[0];
  const crumbs = [
    { label: t("home"), href: "/" },
    { label: t("catalog_title"), href: "/products" },
    ...(category ? [{ label: category.name, href: `/products?category=${encodeURIComponent(category.id)}` }] : []),
    { label: product.name },
  ];

  const specs = buildSpecs(product, t, locale);
  const description = product.description?.trim();

  return (
    <div className="shop-shell pt-5 sm:pt-7">
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <JsonLd data={productJsonLd(product)} />

      <Breadcrumbs items={crumbs} className="mb-4 max-sm:[&_li:last-child]:hidden max-sm:[&_li:nth-last-child(2)>svg]:hidden sm:mb-5" />

      <ProductDetail key={product.id} product={product} />

      {/* ------------------------------------------------- description / specs */}
      <div className="mt-8 mb-10 rounded-2xl border border-line p-4 sm:mt-12 sm:p-6">
        <Tabs
          items={[
            {
              id: "description",
              label: t("description_tab"),
              content: description ? (
                /** Seller-authored HTML is never injected: `description_html`
                 * comes from a marketplace vendor, so rendering it would be a
                 * stored-XSS path into every shopper's browser. The plain-text
                 * field carries the same information safely. */
                <p className="whitespace-pre-line text-sm leading-8 text-ink-soft">{description}</p>
              ) : (
                <p className="text-sm text-ink-soft">{t("spec_no_data")}</p>
              ),
            },
            {
              id: "specifications",
              label: t("specifications"),
              content: specs.length ? (
                <Card>
                  <dl className="space-y-0 p-4">
                    {specs.map((row) => <DataRow key={row.label} label={row.label} value={row.value} dir={row.dir} />)}
                  </dl>
                </Card>
              ) : (
                <p className="text-sm text-ink-soft">{t("spec_no_data")}</p>
              ),
            },
            {
              id: "shipping",
              label: t("shipping_tab"),
              content: (
                <div className="space-y-3 text-sm leading-7 text-ink-soft">
                  <p className="flex items-start gap-2.5">
                    <Icon name="truck" className="mt-1 h-4 w-4 shrink-0 text-jade-700" />
                    {t("hero_trust_delivery")}
                  </p>
                  <p className="flex items-start gap-2.5">
                    <Icon name="wallet" className="mt-1 h-4 w-4 shrink-0 text-jade-700" />
                    {t("footer_payment_body")}
                  </p>
                  <p className="text-ink-soft">{t("shipping_body")}</p>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* ------------------------------------------------------- seller terms */}
      {product.seller?.policies?.length ? (
        <section aria-labelledby="pdp-policies" className="mt-12">
          <SectionHeading id="pdp-policies" title={t("vendor_policies_title")} icon={<Icon name="shield" className="h-5 w-5" />} />
          <div className="grid gap-4 sm:grid-cols-2">
            {product.seller.policies.map((policy) => (
              <Card key={policy.id} className="p-4">
                <h3 className="text-sm font-bold text-ink">{policy.name}</h3>
                {policy.body ? <p className="mt-1.5 whitespace-pre-line text-xs leading-6 text-ink-soft">{policy.body}</p> : null}
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {/* ------------------------------------------------------------ related */}
      <Suspense fallback={null}>
        <RelatedProducts product={product} locale={locale} />
      </Suspense>
    </div>
  );
}

/** A secondary request should not delay the gallery and purchase controls. */
async function RelatedProducts({ product, locale }: { product: Product; locale: Locale }) {
  const category = product.categories?.[0];
  // Related products come from the same category, excluding this one. A failure
  // here removes the rail rather than the page.
  let related: Product[] = [];
  if (category) {
    try {
      const result = await listProducts({ category: category.id, limit: 13, expand: "variants,seller" }, { locale });
      related = uniqueProducts(result.data).filter((item) => item.id !== product.id).slice(0, 12);
    } catch { related = []; }
  }

  const sellerId = product.seller_id || product.seller?.id;
  const fromSeller = !related.length && Boolean(sellerId);
  if (fromSeller) {
    const result = await listProducts({ seller: sellerId, limit: 9, expand: "variants,seller" }, { locale }).catch(() => null);
    related = uniqueProducts(result?.data ?? []).filter((item) => item.id !== product.id);
  }

  if (!related.length) return null;
  return (
    <ProductSection id="pdp-related" icon={fromSeller ? "store" : "sparkles"} products={related}
      titleKey={fromSeller ? "vendor_products_title" : "related_products"}
      href={fromSeller ? `/products?seller=${encodeURIComponent(sellerId ?? "")}` : `/products?category=${encodeURIComponent(category?.id ?? "")}`} />
  );
}

/** Specifications from data the API actually returns: published custom fields
 * first, then the variant's own attributes. Nothing is inferred. */
function buildSpecs(product: Product, t: ReturnType<typeof translator>, locale: Locale): { label: string; value: string; dir?: "ltr" | "rtl" }[] {
  const rows: { label: string; value: string; dir?: "ltr" | "rtl" }[] = [];
  for (const field of product.custom_fields ?? []) rows.push(...customFieldRow(field));
  const variant = buyBoxVariant(product);
  if (variant?.sku && (product.variant_count ?? product.variants?.length ?? 1) === 1) rows.push({ label: t("product_code"), value: variant.sku, dir: "ltr" });
  if (variant?.purchase_unit) rows.push({ label: t("unit"), value: variant.purchase_unit === "unit" ? t("unit") : variant.purchase_unit === "carton" ? t("per_carton") : variant.purchase_unit });
  if (product.available_on) rows.push({ label: t("listed_on"), value: formatDate(product.available_on, locale) });
  return rows;
}

/** A custom field's value is typed by the merchant, so each field_type is
 * rendered from its real shape rather than stringified blindly. */
function customFieldRow(field: CustomField): { label: string; value: string; dir?: "ltr" | "rtl" }[] {
  const label = field.label || field.key;
  const value = field.value;
  if (value == null || value === "") return [];
  if (typeof value === "boolean") return [];
  if (typeof value === "number" || typeof value === "string") {
    const text = String(value);
    // Latin-script values (codes, model numbers) stay LTR inside Dari copy.
    return [{ label, value: text, dir: /[\u0600-\u06FF]/.test(text) ? undefined : "ltr" }];
  }
  if (Array.isArray(value)) {
    const text = value.map((item) => (typeof item === "object" && item ? String((item as Record<string, unknown>).label ?? (item as Record<string, unknown>).name ?? "") : String(item))).filter(Boolean).join("، ");
    return text ? [{ label, value: text }] : [];
  }
  return [];
}

/** schema.org Product. Price and availability come from the same fields the
 * visible page renders, so the structured data cannot drift from what a
 * shopper actually sees. */
function productJsonLd(product: Product) {
  const variant = buyBoxVariant(product);
  const price = variant?.price ?? product.price;
  const image = productImage(product, "hero");
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    sku: variant?.sku || undefined,
    image: image ? absoluteUrl(image) : undefined,
    url: absoluteUrl(`/products/${product.slug}`),
    brand: { "@type": "Brand", name: product.seller?.name || SITE.name },
    ...(product.seller ? { seller: { "@type": "Organization", name: product.seller.name } } : {}),
    offers: price?.amount ? {
      "@type": "Offer",
      price: price.amount,
      priceCurrency: price.currency,
      availability: (variant?.in_stock ?? product.in_stock) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: absoluteUrl(`/products/${product.slug}`),
    } : undefined,
  };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await currentLocale();
  const t = translator(locale);
  try {
    const product = await getProduct(slug, undefined, locale);
    const image = productImage(product, "hero");
    return buildMetadata({
      locale,
      title: product.meta_title || product.name,
      description: product.meta_description || product.description?.slice(0, 160) || t("meta_products_description"),
      path: `/products/${product.slug}`,
      image,
    });
  } catch {
    return buildMetadata({ locale, title: t("product_not_found"), path: `/products/${slug}`, noIndex: true });
  }
}
