"use client";

import { Icon } from "@/components/ui/icons";
import { useLocale } from "@/components/locale-provider";
import { WishlistPanel } from "@/components/wishlist-panel";

/** Saved products, reachable without an account.
 *
 * The heart in the header and on every product card leads here, so a guest can
 * keep a shortlist before signing up — the list is the reason to come back to
 * the store, and putting it behind a login would hide it at the moment it is
 * most useful. */
export default function WishlistPage() {
  const { t } = useLocale();

  return (
    <div className="shop-shell max-w-5xl space-y-6 pt-6 sm:pt-9">
      <header>
        <h1 className="shop-title flex items-center gap-3"><Icon name="heart" className="size-7 text-jade-700" />{t("wishlist_title")}</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">{t("wishlist_subtitle")}</p>
      </header>

      <WishlistPanel heading={false} />
    </div>
  );
}
