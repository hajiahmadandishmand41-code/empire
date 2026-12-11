"use client";

import { useCallback, useEffect, useState } from "react";
import { listPayoutRequests, reviewPayoutRequest, staffLogout, type PayoutRequest } from "@/lib/staff-api";
import { formatAmount } from "@/lib/currency";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { StaffLogin } from "@/components/staff-login";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter, DataRow } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, InlineNotice } from "@/components/ui/states";

const STATUS_TONES: Record<string, BadgeTone> = {
  requested: "saffron", awaiting_second_approval: "gold", approved: "jade", rejected: "red",
};
const OPEN_STATUSES = ["requested", "awaiting_second_approval"];

/** Staff review of payout requests.
 *
 * Approving releases money through Spree's own sweep, so the reviewer has to
 * type the figure they are approving: the amount is prefilled from
 * `expected_amount` — what the sweep would claim right now — and the backend
 * refuses a blank or stale figure rather than sending one nobody read. After a
 * review the row shows `payout_amount`, which is what actually settled, so a
 * provider that capped the transfer is visible instead of assumed away. */
export default function AdminPayoutRequestsPage() {
  const { locale, t } = useLocale();
  const [ready, setReady] = useState(false);
  const [requests, setRequests] = useState<PayoutRequest[]>([]);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonFor, setReasonFor] = useState<number | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await listPayoutRequests("admin");
    setRequests(data);
    // Prefill with what the backend says is payable now; an operator who
    // changes a figure is still re-checked against the ledger on approve.
    setAmounts(Object.fromEntries(data.map((request) => [request.id, request.expected_amount ?? ""])));
    setReady(true);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await listPayoutRequests("admin");
        if (active) {
          setRequests(data);
          setAmounts(Object.fromEntries(data.map((request) => [request.id, request.expected_amount ?? ""])));
          setReady(true);
        }
      } catch { if (active) setReady(false); }
    })();
    return () => { active = false; };
  }, []);

  async function review(id: number, approve: boolean, seller?: string | null) {
    setBusyId(id); setError(null); setDone(null);
    try {
      if (approve) await reviewPayoutRequest(id, true, { amount: (amounts[id] ?? "").trim() });
      else await reviewPayoutRequest(id, false, { reason });
      setReason(""); setReasonFor(null);
      setDone(`${approve ? t("payout_status_approved") : t("payout_status_rejected")} · ${seller || t("seller")}`);
      await load();
    } catch (err) { setError((err as Error).message); }
    finally { setBusyId(null); }
  }

  async function signOut() { await staffLogout("admin"); setReady(false); setRequests([]); }

  const open = requests.filter((request) => OPEN_STATUSES.includes(request.status));
  const settled = requests.filter((request) => !OPEN_STATUSES.includes(request.status));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={t("staff_eyebrow_admin")}
        title={t("payout_review")}
        description={t("admin_payout_body")}
        actions={ready ? <Button variant="outline" size="sm" onClick={signOut}>{t("logout")}</Button> : undefined}
        navigation={[
          { href: "/admin", label: t("admin_dashboard") },
          { href: "/admin/rfqs", label: t("admin_rfq_title") },
          { href: "/admin/payout-requests", label: t("payout_review_link"), current: true },
        ]}
      />

      {!ready ? (
        <StaffLogin audience="admin" onSuccess={() => { void load().catch((err: Error) => setError(err.message)); }} />
      ) : (
        <>
          <ErrorNotice message={error} />
          {done ? <InlineNotice tone="jade" title={done}>{t("payout_reviewed_note")}</InlineNotice> : null}

          <section className="space-y-4">
            <h2 className="flex items-baseline justify-between gap-3 text-lg font-bold text-ink">
              {t("payout_queue")}
              <span className="num text-sm font-medium text-ink-soft">{open.length}</span>
            </h2>
            {open.length === 0 ? (
              <EmptyState icon="wallet" title={t("no_payout_requests")} message={t("payout_queue_empty_body")} />
            ) : open.map((request) => (
              <Card as="article" key={request.id} data-testid="payout-request">
                <CardBody className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="eyebrow">{t("seller")}</p>
                      <p className="mt-1 font-bold text-ink" dir="ltr">{request.seller_name || request.seller_id}</p>
                    </div>
                    <Badge tone={STATUS_TONES[request.status] ?? "gray"}>{t(`payout_status_${request.status}` as "payout_status_requested")}</Badge>
                  </div>
                  <dl>
                    <DataRow label={t("payout_expected_amount")} value={formatAmount(request.expected_amount ?? "0", request.currency, locale)} dir="ltr" />
                    {request.minimum_payout_amount && Number(request.minimum_payout_amount) > 0 ? (
                      <DataRow label={t("payout_minimum_amount")} value={formatAmount(request.minimum_payout_amount, request.currency, locale)} dir="ltr" />
                    ) : null}
                    <DataRow label={t("currency")} value={request.currency} dir="ltr" />
                  </dl>
                  {request.note ? <p className="rounded-2xl bg-paper-deep/60 px-4 py-3 text-sm leading-6 text-ink-soft">{request.note}</p> : null}
                  {request.status === "awaiting_second_approval" ? (
                    <div className="rounded-2xl border border-saffron-400/40 bg-saffron-50 px-4 py-3 text-sm text-saffron-700">
                      <p className="font-semibold">{t("payout_first_signature")} · <span dir="ltr">{request.first_approved_by_id}</span></p>
                      <p className="mt-1 leading-6">{t("payout_second_signature_note")}</p>
                    </div>
                  ) : null}
                </CardBody>
                <CardFooter className="space-y-3">
                  <TextInput
                    label={t("payout_confirm_amount")}
                    inputMode="decimal"
                    dir="ltr"
                    required
                    value={amounts[request.id] ?? ""}
                    onChange={(e) => setAmounts({ ...amounts, [request.id]: e.target.value })}
                    className="max-w-48"
                  />
                  <div className="flex flex-wrap items-end gap-2">
                    <Button
                      size="sm"
                      variant="accent"
                      busy={busyId === request.id}
                      busyLabel={t("loading")}
                      disabled={!(amounts[request.id] ?? "").trim()}
                      onClick={() => review(request.id, true, request.seller_name)}
                    >
                      {t("approve")}
                    </Button>
                    <TextInput
                      label={t("rejection_reason")}
                      value={reasonFor === request.id ? reason : ""}
                      onFocus={() => setReasonFor(request.id)}
                      onChange={(e) => { setReasonFor(request.id); setReason(e.target.value); }}
                      className="min-w-48 flex-1"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-700"
                      busy={busyId === request.id}
                      busyLabel={t("loading")}
                      disabled={reasonFor !== request.id || !reason.trim()}
                      onClick={() => review(request.id, false, request.seller_name)}
                    >
                      {t("reject")}
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            ))}
          </section>

          {settled.length ? (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-ink">{t("payout_settled")}</h2>
              <ul className="space-y-3">
                {settled.map((request) => (
                  <Card as="li" key={request.id} tone="quiet">
                    <CardBody className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <p className="font-semibold text-ink" dir="ltr">{request.seller_name || request.seller_id}</p>
                        <Badge tone={STATUS_TONES[request.status] ?? "gray"}>{t(`payout_status_${request.status}` as "payout_status_requested")}</Badge>
                      </div>
                      <dl>
                        {request.payout_amount ? <DataRow label={t("payout_paid_amount")} value={formatAmount(request.payout_amount, request.currency, locale)} dir="ltr" /> : null}
                        {request.payout_id ? <DataRow label={t("payout_id")} value={<span className="font-mono text-xs">{request.payout_id}</span>} dir="ltr" /> : null}
                        {request.rejection_reason ? <DataRow label={t("rejection_reason")} value={request.rejection_reason} /> : null}
                      </dl>
                    </CardBody>
                  </Card>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
