"use client";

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
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header>
        <p className="eyebrow">{t("my_account")}</p>
        <h1 className="display-title mt-2 text-3xl sm:text-4xl">{t("wishlist_title")}</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">{t("wishlist_subtitle")}</p>
      </header>

      <WishlistPanel heading={false} />
    </div>
  );
}
