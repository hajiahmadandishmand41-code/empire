"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { sameOriginMedia } from "@/lib/api";
import { formatAmount } from "@/lib/currency";
import { formatCount } from "@/lib/numbers";
import { useCart } from "@/components/cart-context";
import { useLocale } from "@/components/locale-provider";
import { useWishlist, type WishlistItem } from "@/components/wishlist-context";
import { ErrorNotice } from "@/components/error-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { RowSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/states";

/** The snapshot is labelled as such. A move only removes an item after the
 * Store accepts the exact saved variant; a generic save links to the chooser. */
export function WishlistPanel({ heading = true }: { heading?: boolean }) {
  const { locale, t } = useLocale();
  const { addItem } = useCart();
  const { items, ready, remove } = useWishlist();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);

  async function move(item: WishlistItem) {
    if (!item.variantId || busyId) return;
    setBusyId(item.id);
    setError(null);
    try {
      await addItem(item.variantId, Math.max(1, item.moq ?? 1), item.name);
      setMoved(true);
      remove(item.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "action_error");
    } finally { setBusyId(null); }
  }

  if (!ready) return <RowSkeleton lines={2} />;
  if (!items.length) return (
    <EmptyState icon={moved ? "check" : "heart"} title={moved ? t("added_to_cart") : t("wishlist_empty")}
      message={moved ? undefined : t("wishlist_empty_body")} actionHref={moved ? "/cart" : "/products"}
      actionLabel={moved ? t("added_view_cart") : t("catalog_title")} secondaryHref={moved ? "/products" : undefined} secondaryLabel={t("continue_shopping")} />
  );

  return (
    <div className="space-y-4">
      {heading ? <h2 className="text-lg font-bold">{t("wishlist_title")}</h2> : null}
      <ErrorNotice message={error} />
      <ul className="divide-y divide-line rounded-2xl border border-line px-4 sm:px-6">
        {items.map((item, index) => {
          const src = sameOriginMedia(item.image);
          const href = `/products/${item.slug}`;
          return (
            <li key={item.id} data-testid="wishlist-item" className="flex flex-wrap items-center gap-3 py-4 sm:gap-5 sm:py-5">
              <Link href={href} className="group flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
                <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper-deep text-ink-soft sm:size-24">
                  {src ? <Image src={src} alt="" fill loading={index < 2 ? "eager" : "lazy"} sizes="96px" className="object-contain mix-blend-multiply" /> : <Icon name="package" className="size-6" />}
                </span>
                <span className="min-w-0 text-xs text-ink-soft sm:text-sm">
                  <span className="block text-sm font-extrabold text-ink group-hover:text-jade-700 sm:text-base">{item.name}</span>
                  {item.variantLabel ? <span className="mt-1 block">{item.variantLabel}</span> : null}
                  {item.moq && item.moq > 1 ? <span className="mt-1 block">{t("badge_moq", { count: formatCount(item.moq, locale) })}</span> : null}
                  <span className="mt-1.5 block">{t("saved_price")}: <bdi className="num font-bold text-jade-700">{formatAmount(item.amount, item.currency, locale)}</bdi></span>
                </span>
              </Link>
              <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                {item.variantId ? (
                  <Button size="sm" variant="outline" busy={busyId === item.id} disabled={!!busyId} iconStart={<Icon name="cart" className="size-4" />} onClick={() => move(item)}>{t("wishlist_move_to_cart")}</Button>
                ) : <ButtonLink href={href} size="sm" variant="outline" iconStart={<Icon name="sliders" className="size-4" />}>{t("shop_options")}</ButtonLink>}
                <Button size="sm" variant="ghost" disabled={busyId === item.id} aria-label={t("remove_from_wishlist")} onClick={() => remove(item.id)}>
                  <Icon name="trash" className="size-5 text-ink-soft hover:text-sale" />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-3 pt-1">
        <ButtonLink href="/cart" iconStart={<Icon name="cart" />}>{t("your_cart")}</ButtonLink>
        <ButtonLink href="/products" variant="outline">{t("continue_shopping")}</ButtonLink>
      </div>
    </div>
  );
}
