import { ShopCover } from "@/components/ui/shop-cover";
import { formatCount } from "@/lib/numbers";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { Card } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icons";
import { SellerApplicationForm } from "@/components/seller/application-form";
import { JsonLd, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator } from "@/lib/i18n";
import { SITE } from "@/lib/site";
import { listRootCategories, type Category } from "@/lib/api";

export async function generateMetadata() {
  const locale = await currentLocale();
  const t = translator(locale);
  return buildMetadata({ locale, title: t("meta_become_seller_title"), description: t("meta_become_seller_description"), path: "/become-seller" });
}

/** Seller application.
 *
 * The categories offered as checkboxes are the store's real taxonomy, so a
 * merchant picks from the same vocabulary buyers browse — not from a list the
 * storefront invented.
 */
export default async function BecomeSellerPage() {
  const locale = await currentLocale();
  const t = translator(locale);

  let categories: Category[] = [];
  try {
    categories = await listRootCategories(24, locale);
  } catch {
    categories = [];
  }

  const benefits: { icon: IconName; title: string; body: string }[] = [
    { icon: "store", title: t("seller_benefit_store_title"), body: t("seller_benefit_store_body") },
    { icon: "wallet", title: t("seller_benefit_payment_title"), body: t("seller_benefit_payment_body") },
    { icon: "quote", title: t("seller_benefit_rfq_title"), body: t("seller_benefit_rfq_body") },
    { icon: "truck", title: t("seller_benefit_shipping_title"), body: t("seller_benefit_shipping_body") },
  ];

  const crumbs = [{ label: t("home"), href: "/" }, { label: t("become_seller") }];

  return (
    <div className="shop-shell pt-5 sm:pt-7">
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <Breadcrumbs items={crumbs} className="mb-5" />

      <ShopCover title={t("seller_application_title")} image="/shop/weave.webp" body={t("seller_application_subtitle")} />
      <p className="mb-6 text-sm leading-7 text-ink-soft">{t("seller_about_hint")}</p>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <SellerApplicationForm categories={categories} />

        <aside className="space-y-4 lg:sticky lg:top-36">
          <Card>
            <h2 className="border-b border-line/60 px-4 py-3 text-sm font-bold text-ink">{t("seller_step_title")}</h2>
            <ol className="space-y-3 px-4 py-4 text-sm leading-7 text-ink-soft">
              {(["seller_step_1", "seller_step_2", "seller_step_3"] as const).map((step, index) => (
                <li className="flex gap-3" key={step}>
                  <span className="num mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-jade-50 text-xs font-bold text-jade-800">{formatCount(index + 1, locale)}</span>
                  {t(step)}
                </li>
              ))}
            </ol>
            <p className="border-t border-line/60 px-4 py-3 text-xs leading-6 text-ink-soft">{t("seller_step_body")}</p>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {benefits.map((benefit) => (
              <Card key={benefit.title} className="p-4">
                <Icon name={benefit.icon} className="h-5 w-5 text-jade-700" />
                <h3 className="mt-2 text-sm font-bold text-ink">{benefit.title}</h3>
                <p className="mt-1 text-xs leading-6 text-ink-soft">{benefit.body}</p>
              </Card>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
