"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createPayoutRequest, listPayoutRequests, listSellerBalances, selectSeller, selectedSeller, sellerMemberships,
  staffLogout, type PayoutRequest, type SellerBalance, type StaffSeller,
} from "@/lib/staff-api";
import { formatAmount } from "@/lib/currency";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { StaffLogin } from "@/components/staff-login";
import { Button } from "@/components/ui/button";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Select, TextArea } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Stat, StatGrid } from "@/components/ui/stat";
import { EmptyState } from "@/components/ui/states";

const STATUS_TONES: Record<string, BadgeTone> = {
  requested: "saffron", awaiting_second_approval: "gold", approved: "jade", rejected: "red",
};

/** The seller's settlement desk.
 *
 * Balances are the native ledger (`GET /seller/balances`, one position per
 * currency), and a request for review is a row Empire owns — money moves only
 * when staff approve it against the sweep. So this screen asks and explains; it
 * never shows a figure it calculated itself. */
export default function SellerPayoutRequestsPage() {
  const { locale, t } = useLocale();
  const [ready, setReady] = useState(false);
  const [requests, setRequests] = useState<PayoutRequest[]>([]);
  const [balances, setBalances] = useState<SellerBalance[]>([]);
  const [sellers, setSellers] = useState<StaffSeller[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [nextRequests, nextBalances, nextSellers] = await Promise.all([listPayoutRequests("seller"), listSellerBalances(), sellerMemberships()]);
    setRequests(nextRequests); setBalances(nextBalances); setSellers(nextSellers); setReady(true);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [nextRequests, nextBalances, nextSellers] = await Promise.all([listPayoutRequests("seller"), listSellerBalances(), sellerMemberships()]);
        if (active) { setRequests(nextRequests); setBalances(nextBalances); setSellers(nextSellers); setReady(true); }
      } catch { if (active) setReady(false); }
    })();
    return () => { active = false; };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null);
    try { await createPayoutRequest(note); setNote(""); await load(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function signOut() { await staffLogout("seller"); setReady(false); setRequests([]); }
  const payable = balances.filter((balance) => Number(balance.balance) > 0);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={t("staff_eyebrow_seller")}
        title={t("payout_requests")}
        description={t("seller_benefit_payment_body")}
        actions={ready ? <Button variant="outline" size="sm" onClick={signOut}>{t("logout")}</Button> : undefined}
        navigation={[
          { href: "/seller", label: t("seller_panel_home") },
          { href: "/seller/rfqs", label: t("seller_rfq_desk") },
          { href: "/seller/payout-requests", label: t("payout_requests"), current: true },
        ]}
      />

      {!ready ? (
        <StaffLogin audience="seller" onSuccess={() => { void load().catch((err: Error) => setError(err.message)); }} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">{t("seller_balances_title")}</p>
            {sellers.length > 1 ? (
              <Select
                label={t("seller")}
                value={selectedSeller() || ""}
                onChange={(e) => { selectSeller(e.target.value); void load().catch((err: Error) => setError(err.message)); }}
                className="w-56"
              >
                {sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.name}</option>)}
              </Select>
            ) : null}
          </div>

          <ErrorNotice message={error} />

          <StatGrid>
            {balances.length === 0 ? (
              <Stat label={t("seller_balances_title")} value={<span className="text-base font-medium text-ink-soft">{t("no_balance")}</span>} />
            ) : balances.map((balance) => (
              <Stat
                key={balance.currency}
                tone={Number(balance.balance) > 0 ? "accent" : "default"}
                label={balance.currency}
                value={formatAmount(balance.balance, balance.currency, locale)}
                hint={Number(balance.balance) > 0 ? t("payout_request_link") : t("no_balance")}
              />
            ))}
          </StatGrid>

          <Card as="section">
            <CardHeader eyebrow={t("payout_requests")} title={t("request_payout")} subtitle={t("payout_note")} />
            <CardBody>
              <form onSubmit={submit} className="space-y-4">
                <TextArea label={t("payout_note")} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" busy={busy} busyLabel={t("loading")} disabled={payable.length === 0}>{t("request_payout")}</Button>
                  <p className="text-xs text-ink-soft">{payable.length === 0 ? t("no_balance") : t("seller_benefit_payment_body")}</p>
                </div>
              </form>
            </CardBody>
          </Card>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-ink">{t("payout_requests")}</h2>
            {requests.length === 0 ? (
              <EmptyState icon="wallet" title={t("no_payout_requests")} />
            ) : (
              <ul className="space-y-3">
                {requests.map((request) => (
                  <Card as="li" key={request.id}>
                    <CardBody className="flex flex-wrap items-center justify-between gap-3" data-testid="payout-request">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink" dir="ltr">{formatAmount(request.expected_amount ?? "0", request.currency, locale)}</p>
                        {request.note ? <p className="mt-1 text-sm text-ink-soft">{request.note}</p> : null}
                        {request.rejection_reason ? <p className="mt-1 text-sm text-red-700">{request.rejection_reason}</p> : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-ink-soft" dir="ltr">{request.currency}</span>
                        <Badge tone={STATUS_TONES[request.status] ?? "gray"}>{t(`payout_status_${request.status}` as "payout_status_requested")}</Badge>
                      </div>
                    </CardBody>
                  </Card>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
