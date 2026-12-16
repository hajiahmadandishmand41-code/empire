import { RfqClient } from "./rfq-client";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { JsonLd, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator } from "@/lib/i18n";
import { latinDigits } from "@/lib/numbers";
import { SITE } from "@/lib/site";

export async function generateMetadata() {
  const locale = await currentLocale();
  const t = translator(locale);
  return buildMetadata({ locale, title: t("meta_rfq_title"), description: t("meta_rfq_description"), path: "/rfq" });
}

export default async function RfqPage({ searchParams }: { searchParams: Promise<{ variant?: string; quantity?: string }> }) {
  const [query, locale] = await Promise.all([searchParams, currentLocale()]);
  const variant = typeof query.variant === "string" ? query.variant : "";
  const requested = typeof query.quantity === "string" ? Number(latinDigits(query.quantity)) : 1;
  const quantity = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  const t = translator(locale);
  const crumbs = [{ label: t("home"), href: "/" }, { label: t("rfq") }];
  return (
    <div className="shop-shell pt-5 sm:pt-7">
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <Breadcrumbs items={crumbs} className="mb-5" />
      <RfqClient key={`${variant}:${quantity}`} variantId={variant} quantity={quantity} />
    </div>
  );
}
