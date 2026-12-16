"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { useCart } from "@/components/cart-context";
import { ErrorNotice } from "@/components/error-notice";
import { Gallery } from "@/components/product/gallery";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { buyBoxVariant, productPricing, sameOriginMedia, type Product, type Variant } from "@/lib/api";
import { formatCount, latinDigits } from "@/lib/numbers";
import { normalizeQuantity, orderQuantity } from "@/lib/order-quantity";
import { cx } from "@/lib/cx";

function VariantChooser({ variants, value, onChange, disabled }: {
  variants: Variant[]; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const { t } = useLocale();
  const label = (item: Variant) => item.options_text || item.sku || t("variant_default");
  if (variants.length < 2) return null;
  if (variants.length > 6) {
    return (
      <label className="shop-label mt-5">
        {t("select_variant")}
        <select id="variant-select" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className="shop-field">
          {variants.map((item) => <option key={item.id} value={item.id}>{label(item)}</option>)}
        </select>
      </label>
    );
  }
  return (
    <fieldset disabled={disabled} className="mt-5">
      <legend className="mb-2 text-sm font-bold">{t("select_variant")}</legend>
      <div className="flex flex-wrap gap-2.5">
        {variants.map((item) => (
          <label key={item.id} className="relative flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-jade-600 has-checked:border-jade-700 has-checked:bg-jade-50 has-checked:text-jade-800 has-focus-visible:ring-2 has-focus-visible:ring-jade-600 has-focus-visible:ring-offset-2">
            <input className="sr-only" type="radio" name="variant" value={item.id} checked={value === item.id} onChange={() => onChange(item.id)} />
            {label(item)}
            {value === item.id ? <Icon name="check" className="size-4" /> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ProductDetail({ product }: { product: Product }) {
  const { locale, t } = useLocale();
  const { addItem, itemCount } = useCart();
  const variants = product.variants ?? [];
  const initial = buyBoxVariant(product);
  const [variantId, setVariantId] = useState(initial?.id || product.buy_box_variant_id || product.default_variant_id);
  const variant = variants.find((item) => item.id === variantId) ?? initial;
  const { first: minimum, step } = orderQuantity(variant);
  const carton = variant?.units_per_carton ?? 0;
  const [input, setInput] = useState(String(minimum));
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quantity = normalizeQuantity(Number(input), variant);
  const { price, compareAt } = productPricing(product, variant);
  const purchasable = product.available && product.purchasable && variant?.purchasable !== false && Boolean(variantId);
  const inStock = variant?.in_stock ?? product.in_stock;
  const backorder = variant?.backorderable ?? product.backorderable;
  const seller = product.seller;
  const logo = sameOriginMedia(seller?.square_logo_url || seller?.logo_url);

  function editQuantity(value: string) {
    const digits = latinDigits(value);
    if (!/^\d{0,9}$/.test(digits)) return;
    setInput(digits);
    setAdded(false);
    setError(null);
  }

  function choose(next: string) {
    setVariantId(next);
    editQuantity(String(normalizeQuantity(quantity, variants.find((item) => item.id === next))));
  }

  async function add() {
    if (!purchasable || busy) return;
    setBusy(true);
    setError(null);
    setInput(String(quantity));
    try {
      await addItem(variantId, quantity, product.name);
      setAdded(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "action_error");
    } finally { setBusy(false); }
  }

  const stepper = "grid h-11 w-9 shrink-0 place-items-center rounded-xl text-jade-700 hover:bg-jade-50 disabled:text-ink-soft/40 sm:w-11";
  return (
    <div className="grid items-start gap-5 md:grid-cols-2 md:gap-[4%] lg:gap-[6%]">
      <Gallery key={variantId} product={product} variant={variant} />
      <section className="min-w-0 lg:pt-3" aria-labelledby="product-title">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs font-semibold sm:text-sm">
          <span className={cx("inline-flex items-center gap-1.5", purchasable ? "text-jade-700" : "text-sale")}>
            <span className="size-2 rounded-full bg-current" />
            {!purchasable ? t("out_of_stock") : inStock ? t("in_stock") : backorder ? t("stock_backorderable") : t("item_available")}
          </span>
          {variant?.sku ? <span className="text-ink-soft">{t("product_code")}: <bdi dir="ltr">{variant.sku}</bdi></span> : null}
        </div>
        <h1 id="product-title" data-testid="product-title" className="shop-title mt-3 lg:text-[2rem]">{product.name}</h1>
        <div className="flex flex-col">
          {seller ? (
            <Link href={`/vendors/${seller.slug || seller.id}`} className="group mt-4 flex w-fit max-w-full items-center gap-2 rounded-lg text-sm font-semibold text-ink-soft">
              <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-jade-50 text-jade-700">
                {logo ? <Image src={logo} alt="" fill sizes="36px" className="object-cover" /> : <Icon name="store" />}
              </span>
              <span>{t("seller_card_title")}:</span>
              <span className="min-w-0 truncate font-bold text-ink group-hover:text-jade-700">{seller.name}</span>
              <Icon name="shield" title={t("seller_card_verified")} className="size-4 shrink-0 text-jade-700" />
              <Icon name="chevronEnd" className="size-4 shrink-0" />
            </Link>
          ) : null}
          <div className="-order-1 mt-3 flex flex-wrap items-baseline gap-2 md:order-none md:mt-5 md:border-t md:border-line md:pt-5" data-testid="product-price">
            <Price amount={price?.amount} currency={price?.currency} locale={locale} compareAt={compareAt} size="xl" />
            {carton > 1 ? <span className="text-sm text-ink-soft">{variant?.purchase_unit === "carton" ? t("per_carton") : t("per_unit")}</span> : null}
          </div>
        </div>
        <VariantChooser value={variantId} variants={variants} onChange={choose} disabled={busy} />

        {minimum > 1 || step > 1 || carton > 1 ? (
          <div className="mt-5 rounded-2xl bg-jade-50 p-4 text-jade-900">
            <h2 className="flex items-center gap-2 text-sm font-bold"><Icon name="package" />{t("wholesale_section_title")}</h2>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {minimum > 1 ? <p>{t("minimum_quantity")}: <strong>{formatCount(minimum, locale)}</strong></p> : null}
              {step > 1 ? <p>{t("order_multiple")}: <strong>{formatCount(step, locale)}</strong></p> : null}
              {carton > 1 ? <p>{t("badge_carton", { count: formatCount(carton, locale) })}</p> : null}
            </div>
            <p className="mt-2 text-xs leading-6">{step > 1 ? t("order_multiple_notice", { count: formatCount(step, locale) }) : t("wholesale_section_body")}</p>
          </div>
        ) : null}

        {/* On phones the buy controls take the place of the tab bar. Keep one
            set of controls in the document, including the quantity input. */}
        <div className="product-actions flex items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:border-t max-md:border-line max-md:bg-white max-md:px-3 max-md:pt-2 max-md:pb-[calc(.5rem+env(safe-area-inset-bottom))] max-md:shadow-[0_-3px_14px_rgb(0_0_0/0.04)] md:mt-6 md:flex-wrap md:items-end md:gap-3">
          <Link href="/cart" aria-label={`${t("cart")}, ${t("cart_badge_count", { count: formatCount(itemCount, locale) })}`} className="relative grid size-11 shrink-0 place-items-center rounded-xl hover:bg-paper-deep md:hidden">
            <Icon name="cart" className="size-6" />
            {itemCount > 0 ? <span className="absolute end-0 top-0 min-w-[1.1rem] rounded-full bg-jade-700 px-1 text-center text-2xs font-bold text-white ring-2 ring-white">{formatCount(itemCount, locale)}</span> : null}
          </Link>
          <div>
            <label htmlFor="quantity" className="mb-2 block text-sm font-bold max-md:sr-only">{t("select_quantity")}</label>
            <div dir="ltr" className="flex h-12 items-center rounded-xl border border-[#cbd4d1]">
              <button type="button" aria-label={t("decrease_quantity")} disabled={busy || quantity <= minimum} className={stepper} onClick={() => editQuantity(String(quantity - step))}><Icon name="minus" /></button>
              <input id="quantity" type="text" inputMode="numeric" disabled={busy} value={input} onChange={(e) => editQuantity(e.target.value)}
                onBlur={() => setInput(String(quantity))} className="num h-9 w-9 rounded-md text-center text-base font-bold sm:w-12" />
              <button type="button" aria-label={t("increase_quantity")} disabled={busy || quantity + step > 999999999} className={stepper} onClick={() => editQuantity(String(quantity + step))}><Icon name="plus" /></button>
            </div>
          </div>
          <Button onClick={add} disabled={!purchasable} busy={busy} busyLabel={t("adding_to_cart")} size="lg" data-testid="add-to-cart"
            className="min-w-0 flex-1 max-md:gap-1 max-md:px-1.5 max-md:text-sm max-[355px]:text-[.78rem] md:min-w-[min(100%,11rem)]" iconStart={<Icon name={added ? "check" : "cart"} className="hidden size-5 shrink-0 md:block" />}>
            {added ? t("added_to_cart") : t("add_to_cart")}
          </Button>
        </div>
        <ErrorNotice message={error} className="mt-4 max-md:fixed max-md:inset-x-3 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-md:z-40 max-md:shadow-raised" />
        {added ? (
          <Link href="/cart" className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-jade-50 px-3 text-sm font-bold text-jade-800 hover:bg-jade-100">
            {t("added_view_cart")}<Icon name="arrowEnd" />
          </Link>
        ) : null}
        {variantId ? (
          <Link href={`/rfq?variant=${encodeURIComponent(variantId)}&quantity=${quantity}`}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-bold transition-colors hover:border-jade-700 hover:text-jade-700">
            <Icon name="quote" className="size-5 shrink-0 text-jade-700" />{t("request_quote_for_product")}
          </Link>
        ) : null}
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5 text-xs font-medium text-ink-soft sm:text-sm">
          <p className="flex items-center gap-2"><Icon name="truck" className="text-jade-700" />{t("hero_trust_delivery")}</p>
          <p className="flex items-center gap-2"><Icon name="wallet" className="text-jade-700" />{t("cash_on_delivery")}</p>
        </div>
      </section>
    </div>
  );
}
