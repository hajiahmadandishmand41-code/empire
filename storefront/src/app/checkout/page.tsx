"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  choosePayment, completeCart, getAccount, getCart, listCompanies, listProvinces, selectDelivery, signedIn, updateCart,
  type Address, type Cart, type Company, type Province, type Purchase,
} from "@/lib/api";
import { formatAmount } from "@/lib/currency";
import { preferredProvince } from "@/lib/destination";
import { storePreview } from "@/lib/store-mode";
import { useLocale } from "@/components/locale-provider";
import { useCart } from "@/components/cart-context";
import { AddressFields, emptyAddress } from "@/components/address-fields";
import { OrderSummary } from "@/components/checkout/summary";
import { ErrorNotice } from "@/components/error-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Select, TextInput } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icons";
import { RowSkeleton } from "@/components/ui/skeleton";
import { EmptyState, InlineNotice } from "@/components/ui/states";
import { cx } from "@/lib/cx";

type Contact = { provinces: Province[]; companies: Company[]; accountEmail?: string };

export default function CheckoutPage() {
  const { t, locale } = useLocale();
  const { cart, loading, pending, error, refreshCart, setCart } = useCart();
  const [contact, setContact] = useState<Contact>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [purchase, setPurchase] = useState<Purchase>();

  useEffect(() => {
    let active = true;
    const loggedIn = signedIn();
    Promise.all([listProvinces(), loggedIn ? getAccount() : null, loggedIn ? listCompanies() : null])
      .then(([regions, buyer, companies]) => {
        if (active) setContact({ provinces: regions.data, companies: companies?.data ?? [], accountEmail: buyer?.email });
      }).catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [locale, attempt]);

  if (purchase) return (
    <div className="shop-shell pt-10 sm:pt-16">
      <div className="shop-panel mx-auto max-w-xl text-center" data-testid="order-success">
        <span className="mx-auto mt-3 grid size-16 place-items-center rounded-full bg-jade-50 text-jade-700"><Icon name="check" className="size-9" /></span>
        <h1 className="shop-title mt-5">{t("order_placed")}</h1>
        <p className="mt-3 text-ink-soft">{t("order_number")}: <bdi dir="ltr" className="font-bold text-ink">{purchase.number || purchase.id}</bdi></p>
        {purchase.orders?.map((order) => <p key={order.id} dir="ltr" className="mt-1 text-sm text-ink-soft">{order.number}</p>)}
        <div className="my-5 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/products">{t("continue_shopping")}</ButtonLink>
          {signedIn() ? <ButtonLink href="/account" variant="outline">{t("my_orders")}</ButtonLink> : null}
        </div>
      </div>
    </div>
  );

  return (
    <div className="shop-shell pt-6 sm:pt-9">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="shop-title">{t("checkout")}</h1>
        <Link href="/cart" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-jade-700 hover:underline"><Icon name="arrowStart" />{t("review_cart")}</Link>
      </div>
      {error || loadFailed ? (
        <ErrorNotice message={error || "backend_error"} onRetry={() => { setLoadFailed(false); setAttempt(attempt + 1); void refreshCart(); }} />
      ) : loading || pending || !contact ? <RowSkeleton lines={4} /> : !cart?.items.length ? (
        <EmptyState title={t("cart_empty")} icon="cart" message={t("cart_empty_message")} actionHref="/products" actionLabel={t("continue_shopping")} />
      ) : (
        <Checkout key={cart.id} cart={cart} contact={contact} complete={(result) => { setPurchase(result); setCart(null); }} />
      )}
    </div>
  );
}

function Step({ label, icon, active = true }: { label: string; icon: IconName; active?: boolean }) {
  return (
    <h2 className="flex items-center gap-3 text-lg font-extrabold">
      <span className={cx("grid size-10 place-items-center rounded-xl", active ? "bg-jade-50 text-jade-700" : "bg-paper-deep text-ink-soft")}><Icon name={icon} className="size-5" /></span>
      {label}
    </h2>
  );
}

function Checkout({ cart, contact, complete }: { cart: Cart; contact: Contact; complete: (purchase: Purchase) => void }) {
  const { locale, t } = useLocale();
  const { setCart } = useCart();
  const { companies, provinces } = contact;
  const [stage, setStage] = useState<"address" | "delivery" | "payment" | null>(null);
  const [error, setError] = useState<{ stage: typeof stage; message: string } | null>(null);
  const [address, setAddress] = useState<Address>(() => cart.shipping_address || {
    ...emptyAddress, state_name: preferredProvince(provinces)?.name ?? "",
  });
  const [billing, setBilling] = useState(cart.billing_address || emptyAddress);
  const [sameBilling, setSameBilling] = useState(!cart.billing_address || cart.billing_address.id === cart.shipping_address?.id);
  const [email, setEmail] = useState(cart.email || contact.accountEmail || "");
  const [companyId, setCompanyId] = useState(cart.company_id || "");
  const [poNumber, setPoNumber] = useState(cart.po_number || "");
  const [editing, setEditing] = useState(true);
  const [methodId, setMethodId] = useState("");
  const [submittedMethod, setSubmittedMethod] = useState("");
  const company = companies.find((item) => item.id === companyId);
  const methods = cart.payment_methods.filter((item) => !item.session_required);
  const paymentMethod = methods.find((item) => item.id === methodId)?.id || methods[0]?.id || "";
  const addressReady = !editing && !!cart.shipping_address;
  const deliveryReady = addressReady && cart.fulfillments.length > 0 && cart.fulfillments.every((item) => item.selected_delivery_rate_id);
  const busy = stage !== null;

  /** A failed step leaves the draft and previous backend totals visible. */
  async function run(next: NonNullable<typeof stage>, action: () => Promise<void>) {
    if (storePreview || busy) return;
    setStage(next);
    setError(null);
    try { await action(); }
    catch (cause) { setError({ stage: next, message: cause instanceof Error ? cause.message : "action_error" }); }
    finally { setStage(null); }
  }

  function saveAddress(event: React.FormEvent) {
    event.preventDefault();
    void run("address", async () => {
      await updateCart({
        email, shipping_address: address, billing_address: sameBilling ? undefined : billing, use_shipping: sameBilling,
        company_id: companyId || null, po_number: companyId && poNumber ? poNumber : null,
      });
      // Rates can change on address / company updates. Use the refreshed
      // fulfillments and prices, not the previous address's quote.
      const next = await getCart();
      setCart(next);
      setEditing(false);
      setSubmittedMethod("");
    });
  }

  function chooseDelivery(fulfillmentId: string, rateId: string) {
    if (!rateId || !addressReady) return;
    void run("delivery", async () => {
      setCart(await selectDelivery(fulfillmentId, rateId));
      setSubmittedMethod("");
    });
  }

  function placeOrder() {
    if (!deliveryReady || !paymentMethod) return;
    void run("payment", async () => {
      // A retry after a failed completion must not post the same payment twice.
      if (submittedMethod !== paymentMethod) {
        await choosePayment(paymentMethod);
        setSubmittedMethod(paymentMethod);
      }
      complete(await completeCart());
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-9">
      <div className="min-w-0 space-y-5">
        <section className="shop-panel">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <Step icon="pin" label={t("shipping_address")} />
            {!editing ? <Button variant="outline" size="sm" disabled={busy} iconStart={<Icon name="edit" />} onClick={() => setEditing(true)}>{t("change_address")}</Button> : null}
          </div>
          {editing ? (
            <form onSubmit={saveAddress} autoComplete={storePreview ? "off" : "on"}>
              {storePreview ? <InlineNotice tone="warning" className="mb-4">{t("preview_checkout")}</InlineNotice> : null}
              <fieldset disabled={busy || storePreview} className="min-w-0 space-y-4">
                <TextInput label={t("email")} type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                {companies.length ? (
                  <Select label={t("company")} value={companyId} onChange={(e) => { setCompanyId(e.target.value); setPoNumber(""); }}>
                    <option value="">{t("personal_purchase")}</option>
                    {companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </Select>
                ) : null}
                {companyId ? <TextInput label={t("po_number")} required={company?.po_number_required ?? cart.po_number_required} dir="ltr" value={poNumber} onChange={(e) => setPoNumber(e.target.value)} /> : null}
                <AddressFields value={address} onChange={setAddress} provinces={provinces} />
                <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={sameBilling} className="size-4 accent-jade-700" onChange={(e) => setSameBilling(e.target.checked)} />{t("same_billing")}</label>
                {!sameBilling ? (
                  <><h3 className="font-bold">{t("billing_address")}</h3><AddressFields value={billing} onChange={setBilling} provinces={provinces} scope="billing" /></>
                ) : null}
                <ErrorNotice message={error?.stage === "address" ? error.message : null} />
                <Button type="submit" busy={stage === "address"} disabled={storePreview} className="w-full sm:w-auto sm:min-w-36" iconEnd={<Icon name="arrowEnd" />}>{t("save")}</Button>
              </fieldset>
            </form>
          ) : (
            <address className="space-y-1.5 text-sm leading-6 text-ink-soft not-italic">
              <p className="font-semibold text-ink">{address.first_name} {address.last_name}</p>
              <p>{[address.state_name, address.city, address.address2, address.address1].filter(Boolean).join(locale === "en" ? ", " : "، ")}</p>
              <p><bdi dir="ltr">{address.phone}</bdi> · <bdi dir="ltr">{email}</bdi></p>
              {company ? <p>{company.name} <bdi>{poNumber}</bdi></p> : null}
            </address>
          )}
        </section>
        <section className="shop-panel space-y-4">
          <Step icon="truck" label={t("delivery_method")} active={addressReady} />
          {!addressReady ? <p className="text-sm leading-6 text-ink-soft">{t("save_address_first")}</p>
            : !cart.fulfillments.length ? <p className="text-sm text-copper">{t("no_delivery")}</p>
            : cart.fulfillments.map((fulfillment) => fulfillment.delivery_rates.length ? (
              <Select key={fulfillment.id} label={t("delivery_method")} id={`delivery-${fulfillment.id}`} required disabled={busy} value={fulfillment.selected_delivery_rate_id || ""}
                onChange={(e) => chooseDelivery(fulfillment.id, e.target.value)}>
                <option value="" disabled>{t("select_delivery")}</option>
                {fulfillment.delivery_rates.map((rate) => <option key={rate.id} value={rate.id}>{rate.name || t("shipping")} — {formatAmount(rate.cost, cart.currency, locale)}</option>)}
              </Select>
            ) : <p key={fulfillment.id} className="text-sm text-copper">{t("no_delivery")}</p>)}
          <ErrorNotice message={error?.stage === "delivery" ? error.message : null} />
        </section>
        <section className="shop-panel space-y-4">
          <Step icon="wallet" label={t("payment_method")} active={deliveryReady} />
          {!deliveryReady ? <p className="text-sm leading-6 text-ink-soft">{t("choose_delivery_first")}</p> : !methods.length ? <p>{t("no_payment_methods")}</p> : methods.map((method) => (
            <label key={method.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 has-checked:border-jade-600 has-checked:bg-jade-50">
              <input type="radio" name="payment" className="mt-1 size-4 accent-jade-700" disabled={busy} value={method.id} checked={paymentMethod === method.id} onChange={() => setMethodId(method.id)} />
              <span><span className="block font-bold">{method.name}</span><span className="text-sm text-ink-soft">{method.description}</span></span>
            </label>
          ))}
        </section>
      </div>
      <OrderSummary cart={cart} review>
        <ErrorNotice message={error?.stage === "payment" ? error.message : null} className="mb-4" />
        <Button type="button" onClick={placeOrder} disabled={busy || !deliveryReady || !paymentMethod || storePreview} busy={stage === "payment"} data-testid="place-order" block size="lg" iconStart={<Icon name="lock" />}>{t("place_order")}</Button>
        {storePreview ? <p className="mt-3 text-center text-sm font-semibold text-copper">{t("preview_finish")}</p> : null}
      </OrderSummary>
    </div>
  );
}
