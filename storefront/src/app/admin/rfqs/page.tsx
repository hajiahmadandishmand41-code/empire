"use client";

import { useCallback, useEffect, useState } from "react";
import { listAdminRfqs, staffLogout, type AdminRfq } from "@/lib/staff-api";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { StaffLogin } from "@/components/staff-login";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, DataRow } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/states";

const STATUS_TONES: Record<string, BadgeTone> = { open: "jade", quoted: "saffron", accepted: "jade", closed: "gray", expired: "gray" };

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

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={t("staff_eyebrow_admin")}
        title={t("admin_rfq_title")}
        description={t("admin_rfq_body")}
        actions={ready ? <Button variant="outline" size="sm" onClick={signOut}>{t("logout")}</Button> : undefined}
        navigation={[
          { href: "/admin", label: t("admin_dashboard") },
          { href: "/admin/rfqs", label: t("admin_rfq_title"), current: true },
          { href: "/admin/payout-requests", label: t("payout_review_link") },
        ]}
      />

      <ErrorNotice message={error} />

      {!ready ? (
        <StaffLogin audience="admin" onSuccess={() => { void load().catch((err: Error) => setError(err.message)); }} />
      ) : rfqs.length === 0 ? (
        <EmptyState icon="quote" title={t("admin_no_rfqs")} />
      ) : (
        <ul className="space-y-3">
          {rfqs.map((rfq) => (
            <Card as="li" key={rfq.id} data-testid="admin-rfq">
              <CardBody className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="min-w-0 font-bold text-ink">{rfq.title}</h2>
                  <Badge tone={STATUS_TONES[rfq.status] ?? "gray"}>{t(`rfq_status_${rfq.status}` as "rfq_status_open")}</Badge>
                </div>
                <dl>
                  <DataRow label={t("rfq_quantity_label")} value={rfq.requested_quantity ?? "—"} dir="ltr" />
                  <DataRow label={t("rfq_currency")} value={rfq.currency} dir="ltr" />
                  <DataRow label={t("admin_rfq_customer")} value={<span className="font-mono text-xs">{rfq.customer_id}</span>} dir="ltr" />
                  {rfq.company_id ? <DataRow label={t("admin_rfq_company")} value={<span className="font-mono text-xs">{rfq.company_id}</span>} dir="ltr" /> : null}
                </dl>
              </CardBody>
            </Card>
          ))}
        </ul>
      )}
    </div>
  );
}
