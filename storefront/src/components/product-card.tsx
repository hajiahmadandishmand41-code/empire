"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/components/cart-context";
import { useLocale } from "@/components/locale-provider";
import { SaveButton } from "@/components/product/save-button";
import { ErrorNotice } from "@/components/error-notice";
import { Icon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { Spinner } from "@/components/ui/button";
import { buyBoxVariant, isWholesale, productImage, productPricing, type Product } from "@/lib/api";
import { discountPercent, formatCount, isNew, percent } from "@/lib/numbers";
import { orderQuantity } from "@/lib/order-quantity";
import { cx } from "@/lib/cx";

export function ProductCard({ product, compact = false, eager = false, heading = "h3" }: { product: Product; compact?: boolean; eager?: boolean; heading?: "h2" | "h3" }) {
  const { locale, t } = useLocale();
  const { addItem } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const variants = product.variants ?? [];
  const variant = buyBoxVariant(product);
  const variantId = variant?.id || product.buy_box_variant_id || product.default_variant_id;
  const Heading = heading;
  const image = productImage(product);
  const { price, compareAt } = productPricing(product, variant);
  const discount = discountPercent(price?.amount, compareAt);
  const chooseOptions = Math.max(product.variant_count ?? 0, variants.length) > 1;
  const purchasable = product.available && product.purchasable && (chooseOptions || (variant?.purchasable !== false && Boolean(variantId)));
  const { first: moq } = orderQuantity(variant);
  const href = `/products/${product.slug}`;

  async function add() {
    if (!variantId || !purchasable) return;
    setBusy(true);
    setError(null);
    try { await addItem(variantId, moq, product.name); }
    catch { setError("action_error"); }
    finally { setBusy(false); }
  }

  const action = "grid size-10 shrink-0 place-items-center rounded-xl border border-jade-700/25 bg-white text-jade-700 transition-colors hover:bg-jade-700 hover:text-white @[12rem]:size-11";
  return (
    <article data-testid="product-card" className="group @container relative flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white transition-colors hover:border-jade-600/50">
      <SaveButton product={product} variant={variant} image={image} chooseOptions={chooseOptions} className="absolute end-1 top-1 z-10 sm:end-1.5 sm:top-1.5" />
      <Link href={href} data-testid="product-link" className="flex min-w-0 flex-1 flex-col rounded-2xl">
        <div className="relative aspect-[1.09] w-full overflow-hidden rounded-t-2xl bg-[#f8f9f9]">
          {image ? (
            <Image
              src={image} loading={eager ? "eager" : "lazy"} alt={product.primary_media?.alt && product.primary_media.alt !== product.name ? product.primary_media.alt : ""} fill
              sizes="(max-width: 640px) 46vw, (max-width: 1024px) 33vw, 260px"
              className={cx("object-contain transition-transform duration-500 group-hover:scale-105", image.startsWith("/shop/") && "p-[9%] mix-blend-multiply")}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-ink-soft/35"><Icon name="package" className="size-12" /></span>
          )}
          <div className="absolute start-2 top-3 text-2xs font-extrabold @[12rem]:start-3.5 @[12rem]:top-4 @[12rem]:text-xs">
            {discount !== null ? (
              <span className="num inline-block rounded-lg bg-sale px-2 py-1 text-white">{discount ? percent(discount, locale) : t("badge_offer")}</span>
            ) : isWholesale(product) ? (
              <span className="rounded-md bg-jade-50 px-2 py-1 text-jade-800">{t("badge_wholesale")}</span>
            ) : isNew(product.available_on) ? (
              <span className="rounded-md bg-jade-100 px-2 py-1 text-jade-800">{t("badge_new")}</span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col items-start gap-1.5 px-3 pt-3.5 sm:px-4">
          {product.seller?.name && !compact ? (
            <p className="inline-flex max-w-full items-center gap-1 text-xs text-ink-soft"><Icon name="store" className="size-4 shrink-0" /><span className="truncate">{product.seller.name}</span></p>
          ) : null}
          <Heading className="line-clamp-2 text-sm leading-6 font-bold text-ink group-hover:text-jade-700 sm:text-[0.95rem]">{product.name}</Heading>
          {moq > 1 ? <span className="text-xs text-ink-soft">{t("badge_moq", { count: formatCount(moq, locale) })}</span> : null}
          {variant?.units_per_carton && variant.units_per_carton > 1 ? <span className="text-xs text-ink-soft">{t("badge_carton", { count: formatCount(variant.units_per_carton, locale) })}</span> : null}
        </div>
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-1 p-2.5 @[12rem]:p-4">
        <Price amount={price?.amount} currency={price?.currency} locale={locale} compareAt={compareAt} showBadge={false} className="max-w-full flex-col-reverse text-start @max-[12rem]:[&>span:first-child]:text-sm @max-[10rem]:[&>span:first-child]:text-[0.8rem] @max-[10rem]:[&>span:last-child:not(:first-child)]:text-2xs" />
        {!purchasable ? (
          <span className="text-xs font-bold text-sale">{t("out_of_stock")}</span>
        ) : chooseOptions ? (
          <Link href={href} aria-label={t("shop_options")} title={t("shop_options")} className={action}><Icon name="sliders" /></Link>
        ) : (
          <button type="button" data-testid="product-card-add" aria-label={t("add_to_cart")} title={t("add_to_cart")} onClick={add} disabled={busy} className={action}>
            {busy ? <Spinner /> : <Icon name="plus" className="size-5" />}
          </button>
        )}
      </div>
      <ErrorNotice message={error} className="m-2" />
    </article>
  );
}
