"use client";

import { useState } from "react";
import Link from "next/link";
import { applyDiscountCode, getProduct, removeCartLineItem, removeDiscountCode, updateCartLineItem, type LineItem } from "@/lib/api";
import { orderQuantity } from "@/lib/order-quantity";
import { formatAmount } from "@/lib/currency";
import { formatCount } from "@/lib/numbers";
import { storePreview } from "@/lib/store-mode";
import { useCart } from "@/components/cart-context";
import { useLocale } from "@/components/locale-provider";
import { LineImage, OrderSummary } from "@/components/checkout/summary";
import { ErrorNotice } from "@/components/error-notice";
import { Button, ButtonLink, Spinner } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/states";
import { RowSkeleton } from "@/components/ui/skeleton";

export default function CartPage() {
  const { locale, t } = useLocale();
  const { cart, loading, pending, setCart, error, refreshCart, itemCount } = useCart();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lineError, setLineError] = useState<{ id: string; message: string } | null>(null);
  const [limits, setLimits] = useState<Record<string, ReturnType<typeof orderQuantity>>>({});
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const busy = pending || busyId !== null;

  async function change(item: LineItem, action: -1 | 1 | "remove") {
    if (busy) return;
    setBusyId(item.id);
    setLineError(null);
    try {
      if (action === "remove") {
        setCart(await removeCartLineItem(item.id));
        return;
      }
      // A Spree line carries a variant ID but not its ordering rules. Look up
      // hints only when editing a multi-unit line, not once per row on load.
      let rule = limits[item.variant_id];
      if (!rule && item.quantity > 1) {
        const product = await getProduct(item.slug, "variants").catch(() => null);
        const variant = product?.variants?.find((entry) => entry.id === item.variant_id);
        if (variant) {
          rule = orderQuantity(variant);
          setLimits((current) => ({ ...current, [item.variant_id]: rule }));
        }
      }
      const quantity = item.quantity + action * (rule?.step ?? 1);
      if (quantity >= (rule?.first ?? 1)) setCart(await updateCartLineItem(item.id, quantity));
    } catch (cause) {
      setLineError({ id: item.id, message: cause instanceof Error ? cause.message : "action_error" });
    } finally { setBusyId(null); }
  }

  async function discount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (storePreview || busy || !cart || (!cart.coupon_code && !code.trim())) return;
    setBusyId("coupon");
    setCodeError(null);
    try {
      // An accepted code can still be pending eligibility: show the Store's
      // coupon, warnings and totals rather than claiming a saving here.
      setCart(cart.coupon_code ? await removeDiscountCode(cart.coupon_code) : await applyDiscountCode(code.trim()));
      setCode("");
    } catch { setCodeError(cart.coupon_code ? t("action_error") : t("discount_failed")); }
    finally { setBusyId(null); }
  }

  const stepper = "grid size-10 place-items-center rounded-xl text-jade-700 hover:bg-jade-50 disabled:text-ink-soft/40 sm:size-11";
  return (
    <div className="shop-shell pt-6 sm:pt-9">
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="shop-title">{t("your_cart")}</h1>
        {itemCount > 0 ? <span className="text-sm text-ink-soft">{t("cart_badge_count", { count: formatCount(itemCount, locale) })}</span> : null}
        <Link href="/products" className="ms-auto inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-jade-700 hover:underline sm:text-sm">
          {t("continue_shopping")}<Icon name="chevronEnd" className="size-4" />
        </Link>
      </div>
      {loading || (pending && !itemCount) ? <RowSkeleton lines={3} /> : error ? <ErrorNotice message={error} onRetry={refreshCart} /> : !cart?.items.length ? (
        <EmptyState icon="cart" title={t("cart_empty")} message={t("cart_empty_message")} actionHref="/products" actionLabel={t("shop_now")} secondaryHref="/wishlist" secondaryLabel={t("wishlist_title")} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem] xl:grid-cols-[1fr_25rem] xl:gap-9">
          <div className="min-w-0 divide-y divide-line rounded-2xl border border-line px-4 sm:px-6">
            {cart.items.map((item, index) => {
              const rule = limits[item.variant_id];
              return (
                <article key={item.id} data-testid="cart-item" aria-busy={busyId === item.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 py-5 sm:gap-x-6 sm:py-6">
                  <Link href={`/products/${item.slug}`} aria-label={item.name} tabIndex={-1} className="rounded-xl sm:row-span-2"><LineImage item={item} eager={index < 3} /></Link>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/products/${item.slug}`} className="text-sm font-extrabold hover:text-jade-700 sm:text-lg">{item.name}</Link>
                      {item.options_text ? <p className="mt-1 text-sm text-ink-soft">{item.options_text}</p> : null}
                      <p className="mt-1.5 text-xs text-ink-soft sm:text-sm">{t("each")}: <span className="num">{formatAmount(item.price, item.currency, locale)}</span></p>
                    </div>
                    <button type="button" disabled={busy} onClick={() => change(item, "remove")} aria-label={t("remove_item")} title={t("remove_item")} data-testid="remove-item"
                      className="-mt-1.5 -me-2 grid size-10 shrink-0 place-items-center rounded-xl text-ink-soft hover:bg-red-50 hover:text-sale disabled:opacity-50">
                      <Icon name="trash" />
                    </button>
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-1">
                    <div className="flex items-center rounded-xl border border-line" dir="ltr">
                      <button type="button" aria-label={t("decrease_quantity")} disabled={busy || item.quantity <= (rule?.first ?? 1)} onClick={() => change(item, -1)} className={stepper}><Icon name="minus" className="size-4" /></button>
                      <output aria-label={t("quantity")} data-testid="item-quantity" className="min-w-8 text-center text-sm font-bold">
                        {busyId === item.id ? <Spinner className="mx-auto size-4" /> : item.quantity}
                      </output>
                      <button type="button" aria-label={t("increase_quantity")} disabled={busy} onClick={() => change(item, 1)} className={stepper}><Icon name="plus" className="size-4" /></button>
                    </div>
                    <p className="num font-extrabold text-jade-700 sm:text-lg" data-testid="item-total">{formatAmount(item.total, item.currency, locale)}</p>
                  </div>
                  {rule && rule.first > 1 ? (
                    <p role="status" className="col-span-2 text-sm text-jade-700 sm:col-span-1 sm:col-start-2">
                      {t("minimum_quantity")}: {formatCount(rule.first, locale)}
                      {rule.step > 1 ? ` · ${t("order_multiple")}: ${formatCount(rule.step, locale)}` : null}
                    </p>
                  ) : null}
                  {lineError?.id === item.id ? <ErrorNotice message={lineError.message} className="col-span-2" /> : null}
                </article>
              );
            })}
          </div>
          <OrderSummary cart={cart}>
            {!storePreview ? (
              <form onSubmit={discount} className="mb-4 border-y border-line py-4">
                <label className="mb-2 flex items-center gap-2 text-sm font-bold" htmlFor="cart-discount">
                  <Icon name="tag" className="size-4 text-jade-700" />{t("discount_code")}
                </label>
                <div className="flex items-center gap-2">
                  <input id="cart-discount" dir="ltr" value={cart.coupon_code || code} readOnly={!!cart.coupon_code}
                    autoComplete="off" onChange={(e) => { setCode(e.target.value); setCodeError(null); }}
                    disabled={busy} required className="shop-field read-only:bg-jade-50" />
                  <Button type="submit" variant="outline" disabled={busy || (!cart.coupon_code && !code.trim())} busy={busyId === "coupon"}>
                    {cart.coupon_code ? t("discount_remove") : t("discount_apply")}
                  </Button>
                </div>
                <ErrorNotice message={codeError} className="mt-3" />
              </form>
            ) : null}
            {busy ? <Button block busy size="lg" disabled>{t("cart_update")}</Button> : (
              <ButtonLink href="/checkout" size="lg" block iconEnd={<Icon name="arrowEnd" />}>{storePreview ? t("preview_review") : t("proceed_to_checkout")}</ButtonLink>
            )}
          </OrderSummary>
        </div>
      )}
    </div>
  );
}
