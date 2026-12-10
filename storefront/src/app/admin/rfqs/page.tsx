"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { listAdminRfqs, staffLogout, type AdminRfq } from "@/lib/staff-api";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { StaffLogin } from "@/components/staff-login";

/** Staff view of the store's quotation pipeline.
 *
 * `GET /admin/empire/rfqs` is the only Empire admin read that has no write
 * beside it: quotes are the seller's to send and the buyer's to accept, and
 * staff oversight means seeing the pipeline, not steering it. */
export default function AdminRfqsPage() {
  const { t } = useLocale();
  const [ready, setReady] = useState(false);
  const [rfqs, setRfqs] = useState<AdminRfq[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => { setRfqs(await listAdminRfqs()); setReady(true); }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try { const data = await listAdminRfqs(); if (active) { setRfqs(data); setReady(true); } }
      catch { if (active) setReady(false); }
    })();
    return () => { active = false; };
  }, []);

  async function signOut() { await staffLogout("admin"); setReady(false); setRfqs([]); }

  return <div className="mx-auto max-w-4xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold">{t("admin_rfq_title")}</h1>
      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/admin" className="rounded-lg border px-4 py-2">{t("admin_dashboard")}</Link>
        <Link href="/admin/payout-requests" className="rounded-lg border px-4 py-2">{t("payout_review_link")}</Link>
      </div>
    </div>
    <p className="text-sm text-gray-600">{t("admin_rfq_body")}</p>
    <ErrorNotice message={error} />
    {!ready ? <StaffLogin audience="admin" onSuccess={() => { void load().catch((err: Error) => setError(err.message)); }} /> : <>
      <div className="flex justify-end"><button onClick={signOut} className="rounded-lg border px-4 py-2 text-sm">{t("logout")}</button></div>
      {rfqs.length === 0 ? <p className="rounded-xl border bg-white p-6">{t("admin_no_rfqs")}</p> : <div className="space-y-3">
        {rfqs.map((rfq) => <article key={rfq.id} className="rounded-xl border bg-white p-5" data-testid="admin-rfq">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">{rfq.title}</h2>
            <span className="text-sm text-gray-600">{t(`rfq_status_${rfq.status}` as "rfq_status_open")}</span>
          </div>
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div><dt className="inline text-gray-500">{t("rfq_quantity_label")}: </dt><dd className="inline font-medium" dir="ltr">{rfq.requested_quantity ?? "—"}</dd></div>
            <div><dt className="inline text-gray-500">{t("rfq_currency")}: </dt><dd className="inline font-medium" dir="ltr">{rfq.currency}</dd></div>
            <div><dt className="inline text-gray-500">{t("admin_rfq_customer")}: </dt><dd className="inline font-medium" dir="ltr">{rfq.customer_id}</dd></div>
            {rfq.company_id && <div><dt className="inline text-gray-500">{t("admin_rfq_company")}: </dt><dd className="inline font-medium" dir="ltr">{rfq.company_id}</dd></div>}
          </dl>
        </article>)}
      </div>}
    </>}
  </div>;
}
