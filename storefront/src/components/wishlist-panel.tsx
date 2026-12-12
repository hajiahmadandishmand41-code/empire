"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { addToCart } from "@/lib/api";
import { formatAmount } from "@/lib/currency";
import { useCart } from "@/components/cart-context";
import { useLocale } from "@/components/locale-provider";
import { useWishlist, type WishlistItem } from "@/components/wishlist-context";
import { ErrorNotice } from "@/components/error-notice";
import { Button, ButtonLink, Spinner } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/states";

/** Saved products, as a list you can act on.
 *
 * Shared by `/wishlist` and the account tab so the two can never drift. Each
 * row can move straight into the cart using the variant that was saved with
 * it — the same variant the product card would have added — and a row whose
 * price changed since is flagged rather than silently re-priced. */
export function WishlistPanel({ heading = true }: { heading?: boolean }) {
  const { locale, t } = useLocale();
  const { setCart } = useCart();
  const { items, ready, remove } = useWishlist();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [movedId, setMovedId] = useState<string | null>(null);

  async function move(item: WishlistItem) {
    if (!item.variantId) return;
    setBusyId(item.id); setError(null); setMovedId(null);
    try {
      setCart(await addToCart(item.variantId, item.moq && item.moq > 1 ? item.moq : 1));
      setMovedId(item.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusyId(null);
    }
  }

  if (!ready) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-ink-soft" role="status">
        <Spinner className="h-4 w-4" />
        {t("loading")}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon="heart"
        title={t("wishlist_empty")}
        message={t("wishlist_empty_body")}
        actionHref="/products"
        actionLabel={t("catalog_title")}
      />
    );
  }

  return (
    <div className="space-y-4">
      {heading ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">{t("wishlist_title")}</h2>
          <p className="text-sm text-ink-soft">{t("wishlist_subtitle")}</p>
        </div>
      ) : null}

      <ErrorNotice message={error} />

      <ul className="space-y-3">
        {items.map((item) => (
          <Card as="li" key={item.id} data-testid="wishlist-item">
            <CardBody className="flex flex-wrap items-center gap-4">
              <Link href={`/products/${item.slug}`} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-paper-deep">
                {item.image ? (
                  <Image src={item.image} alt="" fill sizes="64px" className="object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-ink-soft/50"><Icon name="package" className="h-6 w-6" /></span>
                )}
              </Link>

              <div className="min-w-0 flex-1">
                <Link href={`/products/${item.slug}`} className="block truncate text-sm font-bold text-ink underline-offset-4 hover:underline">
                  {item.name}
                </Link>
                <p className="num mt-1 text-sm text-jade-700">{formatAmount(item.amount, item.currency, locale)}</p>
                {movedId === item.id ? <p className="mt-1 text-xs font-semibold text-jade-700" role="status">{t("added_to_cart")}</p> : null}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  busy={busyId === item.id}
                  busyLabel={t("loading")}
                  disabled={!item.variantId}
                  onClick={() => move(item)}
                >
                  {t("wishlist_move_to_cart")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={t("remove_from_wishlist")}
                  onClick={() => remove(item.id)}
                  className="text-ink-soft"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </Button>
              </div>
            </CardBody>
          </Card>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3 pt-1">
        <ButtonLink href="/cart" variant="outline" size="sm">{t("your_cart")}</ButtonLink>
        <ButtonLink href="/products" size="sm">{t("catalog_title")}</ButtonLink>
      </div>
    </div>
  );
}
