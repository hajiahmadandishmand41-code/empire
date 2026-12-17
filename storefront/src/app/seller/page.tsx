"use client";

import { useState } from "react";
import Link from "next/link";
import { applySeller } from "@/lib/api";
import { storePreview } from "@/lib/store-mode";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { InlineNotice } from "@/components/ui/states";

/** The seller area's front door: apply, then work.
 *
 * Three destinations, each a separate screen rather than one long page — the
 * quotation desk and the payout desk are daily work, the application is a
 * one-time form, and mixing them made the panel read as a form with links. */
export default function SellerPage() {
  const { t } = useLocale();
  const [form, setForm] = useState({ shop_name: "", registration_number: "", email: "", password: "", password_confirmation: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (storePreview) return;
    setError(null);
    if (form.password !== form.password_confirmation) { setError(t("action_error")); return; }
    setBusy(true);
    try { await applySeller(form); setSubmitted(true); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  const destinations = [
    { href: "/seller/rfqs", icon: "quote" as const, title: t("seller_rfq_desk"), body: t("seller_rfq_desk_body") },
    { href: "/seller/payout-requests", icon: "wallet" as const, title: t("payout_requests"), body: t("seller_benefit_payment_body") },
    { href: "/become-seller", icon: "store" as const, title: t("become_seller"), body: t("seller_application_subtitle") },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={t("staff_eyebrow_seller")}
        title={t("seller_panel_home")}
        description={t("seller_about_hint")}
        navigation={[
          { href: "/seller", label: t("seller_panel_home"), current: true },
          { href: "/seller/rfqs", label: t("seller_rfq_desk") },
          { href: "/seller/payout-requests", label: t("payout_requests") },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {destinations.map((destination) => (
          <Link key={destination.href} href={destination.href} className="group">
            <Card className="h-full transition-colors group-hover:border-ink/25">
              <CardBody className="space-y-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-jade-50 text-jade-700">
                  <Icon name={destination.icon} className="h-5 w-5" />
                </span>
                <h2 className="font-bold text-ink">{destination.title}</h2>
                <p className="text-sm leading-6 text-ink-soft">{destination.body}</p>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-jade-700">
                  {t("view_details")} <Icon name="chevronEnd" className="h-4 w-4" flipRtl />
                </span>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>

      {submitted ? (
        <InlineNotice tone="jade" title={t("seller_application_done_title")} testId="seller-application-success">{t("seller_application_done_body")}</InlineNotice>
      ) : (
        <Card as="section" id="apply">
          <CardHeader eyebrow={t("seller_application_title")} title={t("seller_form_identity")} subtitle={t("seller_account_hint")} />
          <CardBody>
            {storePreview ? <InlineNotice tone="warning">{t("preview_seller")}</InlineNotice> : <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <TextInput label={t("shop_name")} required value={form.shop_name} onChange={(e) => setForm({ ...form, shop_name: e.target.value })} />
              <TextInput label={t("registration_number")} hint={t("seller_registration_hint")} value={form.registration_number} onChange={(e) => setForm({ ...form, registration_number: e.target.value })} />
              <TextInput label={t("email")} type="email" required dir="ltr" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <TextInput label={t("password")} type="password" required minLength={8} dir="ltr" autoComplete="new-password" hint={t("seller_password_hint")} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <TextInput label={t("password_confirm")} type="password" required minLength={8} dir="ltr" autoComplete="new-password" value={form.password_confirmation} onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })} />
              <div className="sm:col-span-2 space-y-3">
                <ErrorNotice message={error} />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" busy={busy} busyLabel={t("loading")}>{t("submit")}</Button>
                  <ButtonLink href="/become-seller" variant="outline">{t("seller_application_title")}</ButtonLink>
                </div>
                <p className="text-xs text-ink-soft">{t("seller_apply_terms_note")}</p>
              </div>
            </form>}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
