"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { useCart } from "@/components/cart-context";
import { useWishlist } from "@/components/wishlist-context";
import { ErrorNotice } from "@/components/error-notice";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { Spinner } from "@/components/ui/button";
import {
  addToCart, isOnOffer, isWholesale, productImage, sameOriginMedia,
  type Product, type Variant,
} from "@/lib/api";
import { formatCount } from "@/lib/numbers";
import { isNew } from "@/lib/numbers";
import { cx } from "@/lib/cx";

/** Kept as an alias: `sameOriginMedia` in lib/api.ts is the single
 * implementation, and older pages still import this name. */
export const mediaUrl = sameOriginMedia;

/** The variant the buy box will actually add: Spree's own buy-box choice when
 * it publishes one, otherwise the default variant. */
function buyBoxVariant(product: Product): Variant | undefined {
  const variants = product.variants ?? [];
  if (product.buy_box_variant_id) {
    const chosen = variants.find((variant) => variant.id === product.buy_box_variant_id);
    if (chosen) return chosen;
  }
  if (product.default_variant) return product.default_variant;
  if (product.default_variant_id) return variants.find((variant) => variant.id === product.default_variant_id);
  return variants[0];
}

/** Smallest MOQ across variants — the honest "from" quantity for a card. */
function minimumQuantity(product: Product, variant?: Variant): number {
  const quantities = (product.variants?.length ? product.variants : variant ? [variant] : [])
    .map((item) => item.minimum_order_quantity ?? 1)
    .filter((value) => value > 1);
  return quantities.length ? Math.min(...quantities) : variant?.minimum_order_quantity ?? 1;
}

export function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const { locale, t } = useLocale();
  const { setCart } = useCart();
  const wishlist = useWishlist();
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const variant = buyBoxVariant(product);
  const variantId = variant?.id ?? product.buy_box_variant_id ?? product.default_variant_id;
  const image = productImage(product, "card");
  const price = variant?.price ?? product.price;
  const compareAt = variant?.original_price?.compare_at_amount ?? product.original_price?.compare_at_amount ?? price?.compare_at_amount ?? null;
  const currency = price?.currency || product.price?.currency || "AFN";
  const purchasable = product.available && product.purchasable && Boolean(variantId);
  const moq = minimumQuantity(product, variant);
  const wholesale = isWholesale(product);
  const offer = isOnOffer(product);
  const fresh = isNew(product.available_on);
  const carton = variant?.units_per_carton ?? null;
  const saved = wishlist.has(product.id);

  async function add() {
    if (!variantId) return;
    setBusy(true);
    setError(null);
    try {
      // Adopt the returned cart so the header badge updates immediately; the
      // store is the authority on quantity rules, so its response is kept
      // rather than a locally incremented count.
      setCart(await addToCart(variantId, moq > 1 ? moq : 1));
      setAdded(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  /** The heart saves the card as it is drawn — including the variant the
   * button below would add — so "move to cart" from the favourites list means
   * the same thing as pressing add here. */
  function toggleSaved() {
    wishlist.toggle({
      id: product.id,
      slug: product.slug,
      name: product.name,
      image,
      amount: price?.amount ?? null,
      currency,
      variantId: variantId ?? null,
      moq,
    });
  }

  return (
    <article
      data-testid="product-card"
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-line/90 bg-white shadow-card transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line hover:shadow-lift"
    >
      {/* Outside the link: a button nested in an anchor is invalid, and a
          heart that navigates would be a trap on every touch screen. */}
      <button
        type="button"
        onClick={toggleSaved}
        aria-pressed={saved}
        aria-label={saved ? t("remove_from_wishlist") : t("add_to_wishlist")}
        title={saved ? t("remove_from_wishlist") : t("add_to_wishlist")}
        data-testid="product-card-wishlist"
        className={cx(
          "absolute end-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition-colors",
          saved
            ? "border-jade-200 bg-jade-50 text-jade-700"
            : "border-line/80 bg-white/85 text-ink-soft hover:border-ink/25 hover:text-ink",
        )}
      >
        <Icon name="heart" className="h-4 w-4" title={saved ? t("in_wishlist") : undefined} />
      </button>

      <Link href={`/products/${product.slug}`} data-testid="product-link" className="flex min-w-0 flex-1 flex-col">
        <div className={cx("relative w-full overflow-hidden bg-paper-deep", compact ? "aspect-[4/3]" : "aspect-square")}>
          {image ? (
            <Image
              src={image}
              alt={product.primary_media?.alt || product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-ink-soft/35">
              <Icon name="package" className="h-12 w-12" />
            </span>
          )}

          {/* Badges sit over the image, start-aligned so they follow dir. */}
          <div className="absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-1.5 p-3 pe-14">
            <div className="flex flex-wrap gap-1.5">
              {offer ? <Badge tone="saffron">{t("badge_offer")}</Badge> : null}
              {fresh && !offer ? <Badge tone="jade">{t("badge_new")}</Badge> : null}
              {wholesale ? <Badge tone="navy">{t("badge_wholesale")}</Badge> : null}
            </div>
            {product.seller?.name ? (
              <span className="flex max-w-28 items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-2xs font-semibold text-ink backdrop-blur-sm">
                <Icon name="shield" className="h-3 w-3 shrink-0 text-jade-600" />
                <span className="truncate">{product.seller.name}</span>
              </span>
            ) : null}
          </div>

          {!purchasable ? (
            <span className="absolute inset-x-0 bottom-0 bg-ink/80 px-3 py-1.5 text-center text-2xs font-bold text-white">
              {t("out_of_stock")}
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col px-4 pt-3.5">
          {product.seller?.name && !compact ? (
            <p className="mb-1 truncate text-2xs uppercase tracking-[0.1em] text-ink-soft/80">{product.seller.name}</p>
          ) : null}
          <h3 className={cx("font-semibold leading-6 text-ink underline-offset-4 group-hover:underline", compact ? "line-clamp-1 text-sm" : "line-clamp-2 text-sm")}>
            {product.name}
          </h3>

          {variant?.options_text ? (
            <p className="mt-1 truncate text-2xs text-ink-soft">{variant.options_text}</p>
          ) : null}

          <div className="mt-2">
            <Price amount={price?.amount} currency={currency} locale={locale} compareAt={compareAt} size={compact ? "sm" : "md"} />
          </div>

          {/* Wholesale terms are real variant data, not decoration: MOQ and
              carton size change what the shopper is allowed to add. */}
          {wholesale ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {moq > 1 ? <Badge tone="outline">{t("badge_moq", { count: formatCount(moq, locale) })}</Badge> : null}
              {carton && carton > 1 ? <Badge tone="outline">{t("badge_carton", { count: formatCount(carton, locale) })}</Badge> : null}
            </div>
          ) : null}
        </div>
      </Link>

      <div className="mt-auto p-4 pt-3">
        <button
          type="button"
          onClick={add}
          disabled={busy || !purchasable}
          /** Card-scoped on purpose. `add-to-cart` names the buy-box action on a
           * product page, and a product page also renders related-product cards;
           * sharing one testid put two "add to cart" buttons on that page and made
           * the action ambiguous for a test and for a screen-reader user alike. */
          data-testid="product-card-add"
          className={cx(
            "flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors",
            added
              ? "bg-jade-50 text-jade-700"
              : purchasable
                ? "bg-ink text-white hover:bg-navy-800 active:bg-navy-950 disabled:bg-ink/40"
                : "cursor-not-allowed bg-paper-deep text-ink-soft/60",
          )}
        >
          {busy ? (
            <><Spinner className="h-4 w-4" />{t("adding_to_cart")}</>
          ) : added ? (
            <><Icon name="check" className="h-4 w-4" />{t("added_to_cart")}</>
          ) : purchasable ? (
            <><Icon name="cart" className="h-4 w-4" />{t("add_to_cart")}</>
          ) : (
            t("out_of_stock")
          )}
        </button>
        {added ? (
          <Link href="/cart" className="mt-2 block text-center text-xs font-semibold text-jade-700 underline-offset-4 hover:underline">
            {t("your_cart")}
          </Link>
        ) : null}
        <ErrorNotice message={error} className="mt-2" />
      </div>
    </article>
  );
}
