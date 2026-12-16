"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLocale } from "@/components/locale-provider";
import { Icon } from "@/components/ui/icons";
import { InlineNotice } from "@/components/ui/states";
import { sameOriginMedia, type Cart, type LineItem } from "@/lib/api";
import { formatAmount } from "@/lib/currency";
import { formatCount } from "@/lib/numbers";
import { storePreview } from "@/lib/store-mode";
import { cx } from "@/lib/cx";

export function LineImage({ item, small, eager }: { item: LineItem; small?: boolean; eager?: boolean }) {
  const src = sameOriginMedia(item.thumbnail_url);
  return (
    <span className={cx("relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-paper-deep text-ink-soft", small ? "size-12" : "size-20 sm:size-28")}>
      {src ? <Image src={src} alt="" fill loading={eager ? "eager" : "lazy"} sizes={small ? "48px" : "112px"} className="object-contain mix-blend-multiply" /> : <Icon name="package" className="size-7" />}
    </span>
  );
}

/** Never recompute money in the client. In particular, a missing shipping
 * quote is not the same thing as a free delivery. */
export function OrderSummary({ cart, review = false, children }: { cart: Cart; review?: boolean; children: ReactNode }) {
  const { t, locale } = useLocale();
  const money = (value: string | null | undefined) => formatAmount(value, cart.currency, locale);
  const quoted = cart.delivery_total != null && cart.fulfillments.length > 0 && cart.fulfillments.every((f) => f.selected_delivery_rate_id);
  const discount = cart.discount_total && !/^-?0+(?:\.0+)?$/.test(cart.discount_total);
  return (
    <aside className="shop-panel self-start lg:sticky lg:top-36" aria-labelledby="order-summary">
      <div className="mb-5 flex items-center gap-2.5">
        <Icon name="bag" className="size-6 text-jade-700" />
        <h2 id="order-summary" className="text-lg font-extrabold">{t("order_summary")}</h2>
        {review ? <Link href="/cart" className="ms-auto text-sm font-semibold text-jade-700 hover:underline">{t("cart")}</Link> : null}
      </div>
      {review ? (
        <ul className="mb-5 max-h-64 space-y-4 overflow-y-auto border-b border-line pb-4">
          {cart.items.map((item, index) => (
            <li key={item.id} className="flex items-center gap-2.5 text-xs">
              <LineImage item={item} small eager={index < 2} />
              <div className="min-w-0 flex-1">
                <span className="line-clamp-2 font-bold leading-5">{item.name}</span>
                <span className="text-ink-soft">{item.options_text ? `${item.options_text} · ` : null}{t("quantity")}: {formatCount(item.quantity, locale)}</span>
              </div>
              <span className="num font-semibold">{money(item.total)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="space-y-3.5 text-sm text-ink-soft">
        <div className="flex justify-between gap-3"><dt>{t("subtotal")}</dt><dd className="num font-semibold text-ink">{money(cart.item_total)}</dd></div>
        {discount ? <div className="flex justify-between gap-3 text-jade-700"><dt>{t("cart_discount")}</dt><dd className="num font-bold">{money(cart.discount_total)}</dd></div> : null}
        <div className="flex justify-between gap-3"><dt>{t("shipping")}</dt><dd className="text-end font-medium text-ink">{quoted ? <span className="num">{money(cart.delivery_total)}</span> : t("delivery_at_checkout")}</dd></div>
        {cart.tax_total != null ? <div className="flex justify-between gap-3"><dt>{t("tax")}</dt><dd className="num font-semibold text-ink">{money(cart.tax_total)}</dd></div> : null}
        <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4 text-lg font-extrabold text-ink">
          <dt>{t("total")}</dt><dd className="num text-jade-700" data-testid={review ? "checkout-total" : "cart-total"}>{money(cart.total)}</dd>
        </div>
      </dl>
      {cart.warnings?.length ? (
        <InlineNotice tone="warning" className="mt-4" title={t("cart_warning_title")}>
          {cart.warnings.map((warning, i) => <span key={i} className="block">{warning.message}</span>)}
        </InlineNotice>
      ) : null}
      {review && cart.requirements?.length ? (
        <ul className="mt-4 space-y-1 text-sm leading-6 text-copper">{cart.requirements.map((entry, i) => <li key={i}>{entry.message}</li>)}</ul>
      ) : null}
      <div className="mt-5">{children}</div>
      {storePreview ? (
        <p className="mt-4 flex items-start gap-2 text-xs leading-6 text-ink-soft"><Icon name="info" className="mt-1 size-4 shrink-0 text-copper" />{t("preview_body")}</p>
      ) : !quoted ? <p className="mt-4 text-xs leading-6 text-ink-soft">{t("shipping_hint")}</p> : null}
    </aside>
  );
}
