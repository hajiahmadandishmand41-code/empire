"use client";

import Link from "next/link";
import { useLocale } from "@/components/locale-provider";
import { SITE } from "@/lib/site";

export default function AdminPage() {
  const { t } = useLocale();
  return <div className="mx-auto max-w-xl rounded-2xl border bg-white p-8"><h1 className="mb-4 text-3xl font-bold">{t("admin_dashboard")}</h1><p className="mb-6 text-gray-600">{SITE.name}</p><div className="flex flex-wrap gap-3"><a href="/dashboard" className="inline-block rounded-lg bg-navy-900 px-6 py-3 font-semibold text-white">{t("admin_panel")}</a><Link href="/admin/rfqs" className="inline-block rounded-lg border px-6 py-3 font-semibold">{t("admin_rfq_title")}</Link><Link href="/admin/payout-requests" className="inline-block rounded-lg border px-6 py-3 font-semibold">{t("payout_review_link")}</Link></div></div>;
}
