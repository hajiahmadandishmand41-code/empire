"use client";

import { useEffect, useState } from "react";
import { acceptQuote, createRfq, getRfq, listCompanies, listRfqs, signedIn, type Company, type Rfq } from "@/lib/api";
import { formatAmount } from "@/lib/currency";
import { formatCount, latinDigits } from "@/lib/numbers";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Select, TextArea, TextInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { InlineNotice } from "@/components/ui/states";
import { RowSkeleton } from "@/components/ui/skeleton";
import { ShopCover } from "@/components/ui/shop-cover";
import { storePreview } from "@/lib/store-mode";

export function RfqClient({ variantId, quantity }: { variantId: string; quantity: number }) {
  const { locale, t, td } = useLocale();
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selected, setSelected] = useState<Rfq | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    (async () => {
      if (!signedIn()) { setLoading(false); return; }
      try {
        const [history, members] = await Promise.all([listRfqs(), listCompanies()]);
        if (active) { setRfqs(history.data); setCompanies(members.data); }
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : "backend_error"); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  async function run(action: () => Promise<void>) {
    if (busy || storePreview) return;
    setBusy(true);
    setError(null);
    setPosted(false);
    try { await action(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "action_error"); }
    finally { setBusy(false); }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const numeric = (key: string) => latinDigits(text(key)).replace("٫", ".");
    void run(async () => {
      const request = await createRfq({
        title: text("title"), description: text("description"), requested_quantity: Number(numeric("quantity")),
        variant_id: variantId || undefined, company_id: text("company") || undefined,
        budget_min: numeric("min") || undefined, budget_max: numeric("max") || undefined,
      });
      setRfqs((entries) => [request, ...entries]);
      setPosted(true);
      form.reset();
    });
  }

  function accept(rfqId: number, quoteId: number) {
    void run(async () => {
      const updated = await acceptQuote(rfqId, quoteId);
      setSelected(updated);
      setRfqs((entries) => entries.map((item) => item.id === updated.id ? updated : item));
    });
  }

  if (loading) return <RowSkeleton lines={3} />;
  if (!signedIn()) {
    const params = new URLSearchParams({ continue: "rfq", quantity: String(quantity) });
    if (variantId) params.set("variant", variantId);
    return (
      <>
        <ShopCover title={t("rfq")} image="/shop/harvest.webp" body={t("rfq_intro")}>
          {storePreview ? <ButtonLink href="/wholesale" variant="onDark">{t("wholesale_title")}</ButtonLink> : (
            <>
              <ButtonLink href={`/login?${params}`} variant="onDark">{t("login")}</ButtonLink>
              <ButtonLink href={`/register?${params}`} variant="onDark">{t("register")}</ButtonLink>
            </>
          )}
        </ShopCover>
        {storePreview ? <InlineNotice tone="warning" className="mb-6">{t("preview_rfq")}</InlineNotice> : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(["wholesale_step_1", "wholesale_step_2", "wholesale_step_3", "wholesale_step_4"] as const).map((step, index) => (
            <div className="shop-panel flex items-start gap-3 text-sm leading-7" key={step}>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-jade-50 font-bold text-jade-800">{formatCount(index + 1, locale)}</span>{t(step)}
            </div>
          ))}
        </div>
      </>
    );
  }
  return (
    <div className="space-y-6">
      <h1 className="shop-title">{t("rfq")}</h1>
      <ErrorNotice message={error} />
      {posted ? <InlineNotice>{t("rfq_submit_success")}</InlineNotice> : null}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <form onSubmit={submit} className="shop-panel space-y-4">
          <TextInput name="title" label={t("rfq_title")} required maxLength={200} />
          <TextArea name="description" label={t("rfq_description")} rows={3} />
          <TextInput name="quantity" inputMode="numeric" pattern="[0۰٠]*[1-9۱-۹١-٩][0-9۰-۹٠-٩]*" maxLength={9} dir="ltr" required label={t("requested_quantity")} defaultValue={quantity} />
          {companies.length ? (
            <Select name="company" label={t("company")}>
              <option value="">{t("personal_purchase")}</option>
              {companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <TextInput name="min" inputMode="decimal" dir="ltr" pattern="[0-9۰-۹٠-٩]+([.٫][0-9۰-۹٠-٩]{1,2})?" label={t("budget_min")} />
            <TextInput name="max" inputMode="decimal" dir="ltr" pattern="[0-9۰-۹٠-٩]+([.٫][0-9۰-۹٠-٩]{1,2})?" label={t("budget_max")} />
          </div>
          <Button type="submit" busy={busy} iconEnd={<Icon name="arrowEnd" />}>{t("rfq_banner_cta")}</Button>
        </form>
        <section className="shop-panel">
          <h2 className="mb-3 text-xl font-bold">{t("account_nav_rfqs")}</h2>
          {!rfqs.length ? <p className="text-sm text-ink-soft">{t("no_rfqs")}</p> : rfqs.map((rfq) => (
            <div key={rfq.id} className="border-t border-line">
              <button className="flex w-full flex-wrap items-center justify-between gap-2 py-4 text-start font-bold text-jade-700 hover:underline" type="button" aria-expanded={selected?.id === rfq.id} disabled={busy}
                onClick={() => run(async () => setSelected(selected?.id === rfq.id ? null : await getRfq(rfq.id)))}>
                {rfq.title}
                <span className="text-xs font-medium text-ink-soft">{td(`rfq_status_${rfq.status}`, rfq.status)} · {t("quantity")}: {formatCount(rfq.requested_quantity, locale)}</span>
              </button>
              {selected?.id === rfq.id ? (
                <div className="mb-5 space-y-3 rounded-xl bg-paper-deep p-4 text-sm">
                  <h3 className="font-bold">{t("quotes")}</h3>
                  {selected.status === "accepted" ? <InlineNotice>{t("rfq_accepted_note")}</InlineNotice> : null}
                  {selected.quotes?.length ? selected.quotes.map((offer) => (
                    <div key={offer.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4">
                      <div>
                        <p className="font-bold"><bdi>{offer.seller_name}</bdi> <bdi className="num">{formatAmount(offer.amount, offer.currency, locale)}</bdi></p>
                        <p className="mt-1 text-ink-soft">{td(`quote_status_${offer.status}`, offer.status)}</p>
                        {offer.notes ? <p className="mt-2 whitespace-pre-line">{offer.notes}</p> : null}
                      </div>
                      {offer.status === "pending" && selected.status !== "accepted" ? (
                        <Button disabled={busy} size="sm" onClick={() => accept(selected.id, offer.id)}>{t("accept_quote")}</Button>
                      ) : null}
                    </div>
                  )) : <p className="text-ink-soft">{t("rfq_no_quotes")}</p>}
                </div>
              ) : null}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
