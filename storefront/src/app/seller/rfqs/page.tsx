"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createSellerQuote, listSellerRfqs, selectSeller, selectedSeller, sellerMemberships, staffLogout,
  type SellerRfq, type StaffSeller,
} from "@/lib/staff-api";
import { formatAmount } from "@/lib/currency";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { StaffLogin } from "@/components/staff-login";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter, DataRow } from "@/components/ui/card";
import { Select, TextInput } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, InlineNotice } from "@/components/ui/states";

const STATUS_TONES: Record<string, BadgeTone> = { open: "jade", quoted: "saffron", accepted: "jade", closed: "gray", expired: "gray" };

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
  async function switchSeller(id: string) { selectSeller(id); await load().catch((err: Error) => setError(err.message)); }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={t("staff_eyebrow_seller")}
        title={t("seller_rfq_desk")}
        description={t("seller_rfq_desk_body")}
        actions={ready ? <Button variant="outline" size="sm" onClick={signOut}>{t("logout")}</Button> : undefined}
        navigation={[
          { href: "/seller", label: t("seller_panel_home") },
          { href: "/seller/rfqs", label: t("seller_rfq_desk"), current: true },
          { href: "/seller/payout-requests", label: t("payout_requests") },
        ]}
      />

      <ErrorNotice message={error} />

      {!ready ? (
        <StaffLogin audience="seller" onSuccess={() => { void load().catch((err: Error) => setError(err.message)); }} />
      ) : (
        <>
          {sellers.length > 1 ? (
            <Select label={t("seller")} value={selectedSeller() || ""} onChange={(e) => void switchSeller(e.target.value)} className="max-w-56">
              {sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.name}</option>)}
            </Select>
          ) : null}

          <section className="space-y-4">
            <h2 className="flex items-baseline justify-between gap-3 text-lg font-bold text-ink">
              {t("seller_open_rfqs")}
              <span className="num text-sm font-medium text-ink-soft">{rfqs.length}</span>
            </h2>

            {rfqs.length === 0 ? (
              <EmptyState icon="quote" title={t("seller_no_open_rfqs")} actionHref="/seller" actionLabel={t("seller_panel_home")} />
            ) : rfqs.map((rfq) => {
              const value = draft(rfq.id);
              const quoted = rfq.quote !== null && rfq.quote !== undefined;
              const answerable = !rfq.expired && (rfq.status === "open" || rfq.status === "quoted") && !quoted;
              return (
                <Card as="article" key={rfq.id} data-testid="seller-rfq">
                  <CardBody className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-bold text-ink">{rfq.title}</h3>
                        {rfq.company_name ? <p className="mt-0.5 text-sm text-ink-soft">{t("seller_rfq_buyer")} · {rfq.company_name}</p> : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {rfq.expired ? <Badge tone="gray">{t("seller_rfq_expired")}</Badge> : null}
                        <Badge tone={STATUS_TONES[rfq.status] ?? "gray"}>{t(`rfq_status_${rfq.status}` as "rfq_status_open")}</Badge>
                      </div>
                    </div>

                    {rfq.description ? <p className="text-sm leading-6 text-ink-soft">{rfq.description}</p> : null}

                    <dl>
                      <DataRow label={t("seller_rfq_quantity_label")} value={rfq.requested_quantity} dir="ltr" />
                      {(rfq.budget_min || rfq.budget_max) ? (
                        <DataRow
                          label={t("seller_rfq_budget")}
                          dir="ltr"
                          value={`${rfq.budget_min ? formatAmount(rfq.budget_min, rfq.currency, locale) : "—"} – ${rfq.budget_max ? formatAmount(rfq.budget_max, rfq.currency, locale) : "—"}`}
                        />
                      ) : null}
                    </dl>

                    {quoted ? (
                      <div className="rounded-2xl border border-jade-200 bg-jade-50/70 px-4 py-3 text-sm text-jade-900">
                        <p className="font-semibold">{t("seller_already_quoted")}</p>
                        <p className="num mt-1" dir="ltr">
                          {formatAmount(rfq.quote!.amount, rfq.quote!.currency, locale)} · {t(`quote_status_${rfq.quote!.status}` as "quote_status_pending")}
                        </p>
                        {rfq.quote!.notes ? <p className="mt-1 text-jade-800/80">{rfq.quote!.notes}</p> : null}
                      </div>
                    ) : null}

                    {sentId === rfq.id ? <InlineNotice tone="jade">{t("seller_quote_success")}</InlineNotice> : null}
                  </CardBody>

                  {answerable ? (
                    <CardFooter>
                      <form onSubmit={(event) => submit(event, rfq)} className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
                        <TextInput label={t("seller_quote_amount")} required inputMode="decimal" dir="ltr" value={value.amount} onChange={(e) => edit(rfq.id, { amount: e.target.value })} />
                        <TextInput label={t("seller_quote_notes")} value={value.notes} onChange={(e) => edit(rfq.id, { notes: e.target.value })} />
                        <Button type="submit" busy={busyId === rfq.id} busyLabel={t("loading")} className="sm:mb-0.5">
                          {t("seller_submit_quote")}
                        </Button>
                        <p className="text-xs leading-5 text-ink-soft sm:col-span-3">{t("seller_quote_hint")}</p>
                      </form>
                    </CardFooter>
                  ) : quoted || rfq.expired ? null : (
                    <CardFooter><p className="text-sm text-ink-soft">{t("seller_rfq_expired")}</p></CardFooter>
                  )}
                </Card>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
