"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { listPayoutRequests, reviewPayoutRequest, staffLogout, type PayoutRequest } from "@/lib/staff-api";
import { formatAmount } from "@/lib/currency";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { StaffLogin } from "@/components/staff-login";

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

  async function review(id: number, approve: boolean) {
    setBusyId(id); setError(null);
    try {
      if (approve) await reviewPayoutRequest(id, true, { amount: (amounts[id] ?? "").trim() });
      else await reviewPayoutRequest(id, false, { reason });
      setReason(""); setReasonFor(null);
      await load();
    } catch (err) { setError((err as Error).message); }
    finally { setBusyId(null); }
  }

  async function signOut() { await staffLogout("admin"); setReady(false); setRequests([]); }

  return <div className="mx-auto max-w-4xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold">{t("payout_review")}</h1>
      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/admin" className="rounded-lg border px-4 py-2">{t("admin_dashboard")}</Link>
        <Link href="/admin/rfqs" className="rounded-lg border px-4 py-2">{t("admin_rfq_title")}</Link>
      </div>
    </div>
    <ErrorNotice message={error} />
    {!ready ? <StaffLogin audience="admin" onSuccess={() => { void load().catch((err: Error) => setError(err.message)); }} /> : <>
      <div className="flex justify-end"><button onClick={signOut} className="rounded-lg border px-4 py-2 text-sm">{t("logout")}</button></div>
      {requests.length === 0 ? <p className="rounded-xl border bg-white p-6">{t("no_payout_requests")}</p> : <div className="space-y-4">
        {requests.map((request) => <article key={request.id} className="space-y-3 rounded-xl border bg-white p-5" data-testid="payout-request">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-semibold">{request.seller_name || request.seller_id}</span>
            <span className="text-sm">{t(`payout_status_${request.status}` as "payout_status_requested")}</span>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div><dt className="inline text-gray-500">{t("payout_expected_amount")}: </dt><dd className="inline font-semibold" dir="ltr">{formatAmount(request.expected_amount ?? "0", request.currency, locale)}</dd></div>
            {request.minimum_payout_amount && Number(request.minimum_payout_amount) > 0 && <div><dt className="inline text-gray-500">{t("payout_minimum_amount")}: </dt><dd className="inline" dir="ltr">{formatAmount(request.minimum_payout_amount, request.currency, locale)}</dd></div>}
            {request.payout_amount && <div><dt className="inline text-gray-500">{t("payout_paid_amount")}: </dt><dd className="inline font-semibold" dir="ltr">{formatAmount(request.payout_amount, request.currency, locale)}</dd></div>}
            {request.payout_id && <div><dt className="inline text-gray-500">{t("payout_id")}: </dt><dd className="inline text-xs" dir="ltr">{request.payout_id}</dd></div>}
          </dl>
          {request.note && <p className="text-sm text-gray-600">{request.note}</p>}
          {request.rejection_reason && <p className="text-sm text-red-700">{t("rejection_reason")}: {request.rejection_reason}</p>}
          {request.status === "requested" && <div className="flex flex-wrap items-end gap-3 border-t pt-3">
            <label className="block text-sm">{t("payout_confirm_amount")}
              <input required inputMode="decimal" value={amounts[request.id] ?? ""} onChange={(e) => setAmounts({ ...amounts, [request.id]: e.target.value })} className="mt-1 w-40 rounded-lg border p-2 text-sm" dir="ltr" />
            </label>
            <button disabled={busyId === request.id || !(amounts[request.id] ?? "").trim()} onClick={() => review(request.id, true)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm text-white disabled:opacity-50">{t("approve")}</button>
            <input value={reasonFor === request.id ? reason : ""} onFocus={() => setReasonFor(request.id)} onChange={(e) => { setReasonFor(request.id); setReason(e.target.value); }} placeholder={t("rejection_reason")} className="min-w-48 flex-1 rounded-lg border p-2 text-sm" />
            <button disabled={busyId === request.id || reasonFor !== request.id || !reason.trim()} onClick={() => review(request.id, false)} className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700 disabled:opacity-50">{t("reject")}</button>
          </div>}
        </article>)}
      </div>}
    </>}
  </div>;
}
