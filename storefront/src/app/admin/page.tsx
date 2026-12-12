"use client";

import Link from "next/link";
import { useLocale } from "@/components/locale-provider";
import { SITE } from "@/lib/site";
import { Card, CardBody } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";

/** The staff area's front door.
 *
 * Three destinations, no figures: Empire admin has no dashboard aggregate to
 * show yet, and a screen full of zeros would imply one. Spree's own `/dashboard`
 * stays one click away for the store-wide numbers it already owns. */
export default function AdminPage() {
  const { t } = useLocale();

  const destinations: { href: string; icon: IconName; title: string; body: string; external?: boolean }[] = [
    { href: "/dashboard", icon: "chart", title: t("admin_panel"), body: t("admin_panel_body"), external: true },
    { href: "/admin/rfqs", icon: "quote", title: t("admin_rfq_title"), body: t("admin_rfq_body") },
    { href: "/admin/payout-requests", icon: "wallet", title: t("payout_review_link"), body: t("admin_payout_body") },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={t("staff_eyebrow_admin")}
        title={t("admin_dashboard")}
        description={`${SITE.name} — ${t("admin_about_hint")}`}
        navigation={[
          { href: "/admin", label: t("admin_dashboard"), current: true },
          { href: "/admin/rfqs", label: t("admin_rfq_title") },
          { href: "/admin/payout-requests", label: t("payout_review_link") },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {destinations.map((destination) => {
          const content = (
            <Card className="h-full transition-colors hover:border-ink/25">
              <CardBody className="space-y-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-paper-deep text-ink">
                  <Icon name={destination.icon} className="h-5 w-5" />
                </span>
                <h2 className="font-bold text-ink">{destination.title}</h2>
                <p className="text-sm leading-6 text-ink-soft">{destination.body}</p>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink">
                  {t("view_details")} <Icon name="chevronEnd" className="h-4 w-4" flipRtl />
                </span>
              </CardBody>
            </Card>
          );
          return destination.external
            ? <a key={destination.href} href={destination.href} className="group">{content}</a>
            : <Link key={destination.href} href={destination.href} className="group">{content}</Link>;
        })}
      </div>
    </div>
  );
}
