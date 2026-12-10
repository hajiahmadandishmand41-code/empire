"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  createSellerQuote, listSellerRfqs, selectSeller, selectedSeller, sellerMemberships, staffLogout,
  type SellerRfq, type StaffSeller,
} from "@/lib/staff-api";
import { formatAmount } from "@/lib/currency";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { StaffLogin } from "@/components/staff-login";

/** The seller's quotation inbox.
 *
 * Reads the Empire inbox endpoint (`GET /seller/empire/rfqs`), which is scoped
 * to the seller named by `X-Spree-Seller-Id`: requests addressed to them plus
 * the ones open to every approved seller. Quoting is Spree's own
 * `POST /seller/empire/quotes`, so nothing here owns a second write path.
 *
 * `expired` comes from the backend rather than being re-derived from
 * `expires_at` on the client — one clock decides whether a request is still
 * answerable, and it is the one that will reject the quote. */
export default function SellerRfqsPage() {
  const { locale, t } = useLocale();
  const [ready, setReady] = useState(false);
  const [rfqs, setRfqs] = useState<SellerRfq[]>([]);
  const [sellers, setSellers] = useState<StaffSeller[]>([]);
  const [drafts, setDrafts] = useState<Record<number, { amount: string; notes: string }>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentId, setSentId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [inbox, memberships] = await Promise.all([listSellerRfqs(), sellerMemberships()]);
    setRfqs(inbox); setSellers(memberships); setReady(true);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [inbox, memberships] = await Promise.all([listSellerRfqs(), sellerMemberships()]);
        if (active) { setRfqs(inbox); setSellers(memberships); setReady(true); }
      } catch { if (active) setReady(false); }
    })();
    return () => { active = false; };
  }, []);

  function draft(id: number) { return drafts[id] ?? { amount: "", notes: "" }; }
  function edit(id: number, patch: Partial<{ amount: string; notes: string }>) {
    setDrafts((current) => ({ ...current, [id]: { ...draft(id), ...patch } }));
  }

  async function submit(event: React.FormEvent, rfq: SellerRfq) {
    event.preventDefault();
    const value = draft(rfq.id);
    setBusyId(rfq.id); setError(null); setSentId(null);
    try {
      await createSellerQuote(rfq.id, value.amount.trim(), value.notes.trim() || undefined);
      setSentId(rfq.id); setDrafts((current) => ({ ...current, [rfq.id]: { amount: "", notes: "" } }));
      await load();
    } catch (err) { setError((err as Error).message); }
    finally { setBusyId(null); }
  }

  async function signOut() { await staffLogout("seller"); setReady(false); setRfqs([]); }

  return <div className="mx-auto max-w-4xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold">{t("seller_rfq_desk")}</h1>
      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/seller" className="rounded-lg border px-4 py-2">{t("seller_panel_home")}</Link>
        <Link href="/seller/payout-requests" className="rounded-lg border px-4 py-2">{t("payout_requests")}</Link>
      </div>
    </div>
    <p className="text-sm text-gray-600">{t("seller_rfq_desk_body")}</p>
    <ErrorNotice message={error} />
    {!ready ? <StaffLogin audience="seller" onSuccess={() => { void load().catch((err: Error) => setError(err.message)); }} /> : <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {sellers.length > 1 && <select value={selectedSeller() || ""} onChange={(e) => { selectSeller(e.target.value); void load().catch((err: Error) => setError(err.message)); }} className="rounded-lg border p-2">{sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.name}</option>)}</select>}
        <button onClick={signOut} className="rounded-lg border px-4 py-2 text-sm">{t("logout")}</button>
      </div>
      <section className="space-y-4">
        <h2 className="text-lg font-bold">{t("seller_open_rfqs")}</h2>
        {rfqs.length === 0 ? <p className="rounded-xl border bg-white p-6">{t("seller_no_open_rfqs")}</p> : rfqs.map((rfq) => {
          const value = draft(rfq.id);
          const quoted = rfq.quote !== null && rfq.quote !== undefined;
          const answerable = !rfq.expired && (rfq.status === "open" || rfq.status === "quoted") && !quoted;
          return <article key={rfq.id} className="space-y-4 rounded-xl border bg-white p-5" data-testid="seller-rfq">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">{rfq.title}</h3>
              <span className="text-sm text-gray-600">{t(`rfq_status_${rfq.status}` as "rfq_status_open")}{rfq.expired ? ` · ${t("seller_rfq_expired")}` : ""}</span>
            </div>
            {rfq.description && <p className="text-sm text-gray-600">{rfq.description}</p>}
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm" dir="auto">
              <div><dt className="inline text-gray-500">{t("seller_rfq_quantity_label")}: </dt><dd className="inline font-medium" dir="ltr">{rfq.requested_quantity}</dd></div>
              {(rfq.budget_min || rfq.budget_max) && <div><dt className="inline text-gray-500">{t("seller_rfq_budget")}: </dt><dd className="inline font-medium" dir="ltr">{rfq.budget_min ? formatAmount(rfq.budget_min, rfq.currency, locale) : "—"} – {rfq.budget_max ? formatAmount(rfq.budget_max, rfq.currency, locale) : "—"}</dd></div>}
              {rfq.company_name && <div><dt className="inline text-gray-500">{t("seller_rfq_buyer")}: </dt><dd className="inline font-medium">{rfq.company_name}</dd></div>}
            </dl>
            {quoted ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm" dir="auto">
              <p className="font-medium">{t("seller_already_quoted")}</p>
              <p dir="ltr">{formatAmount(rfq.quote!.amount, rfq.quote!.currency, locale)} · {t(`quote_status_${rfq.quote!.status}` as "quote_status_pending")}</p>
              {rfq.quote!.notes && <p className="text-gray-600">{rfq.quote!.notes}</p>}
            </div> : answerable ? <form onSubmit={(event) => submit(event, rfq)} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="block text-sm">{t("seller_quote_amount")}<input required inputMode="decimal" value={value.amount} onChange={(e) => edit(rfq.id, { amount: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" dir="ltr" /></label>
              <label className="block text-sm">{t("seller_quote_notes")}<input value={value.notes} onChange={(e) => edit(rfq.id, { notes: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" /></label>
              <button disabled={busyId === rfq.id} className="rounded-lg bg-navy-900 px-5 py-2.5 font-semibold text-white disabled:opacity-50">{busyId === rfq.id ? t("loading") : t("seller_submit_quote")}</button>
              <p className="text-xs text-gray-500 sm:col-span-3">{t("seller_quote_hint")}</p>
            </form> : <p className="text-sm text-gray-500">{t("seller_rfq_expired")}</p>}
            {sentId === rfq.id && <p role="status" className="text-sm font-medium text-emerald-700">{t("seller_quote_success")}</p>}
          </article>;
        })}
      </section>
    </>}
  </div>;
}
