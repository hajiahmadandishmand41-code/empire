"use client";

import { useLocale } from "@/components/locale-provider";
import { useWishlist } from "@/components/wishlist-context";
import { Icon } from "@/components/ui/icons";
import type { Product, Variant } from "@/lib/api";
import { orderQuantity } from "@/lib/order-quantity";
import { cx } from "@/lib/cx";

/** Save a particular buy-box option. A list card with unresolved options
 * still saves the product but must link back to the chooser before adding. */
export function SaveButton({ product, variant, image, chooseOptions = false, className }: {
  product: Product; variant?: Variant; image: string | null; chooseOptions?: boolean; className?: string;
}) {
  const { t } = useLocale();
  const wishlist = useWishlist();
  const saved = wishlist.has(product.id);
  const price = variant?.price ?? product.price;
  const label = saved ? t("remove_from_wishlist") : t("add_to_wishlist");
  return (
    <button
      type="button" aria-pressed={saved} aria-label={label} title={label} data-testid="product-card-wishlist"
      className={cx("group/save grid size-11 shrink-0 place-items-center rounded-full hover:text-sale", saved ? "text-sale" : "text-ink-soft", className)}
      onClick={() => wishlist.toggle({
        id: product.id, slug: product.slug, name: product.name, image,
        amount: price?.amount ?? null, currency: price?.currency ?? "AFN",
        variantId: chooseOptions ? null : variant?.id || product.buy_box_variant_id || product.default_variant_id,
        moq: orderQuantity(variant).first,
        variantLabel: chooseOptions ? undefined : variant?.options_text,
      })}
    >
      <span className="grid size-8 place-items-center rounded-full bg-white/90 transition-transform group-hover/save:scale-110">
        <Icon name="heart" className={cx("size-5", saved && "fill-current")} />
      </span>
    </button>
  );
}
