"use client";

import { useEffect, useState } from "react";
import { listCompanies, signedIn, type Company } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { RowSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/states";
import { storePreview } from "@/lib/store-mode";

export default function CompanyPage() {
  const { t } = useLocale();
  const [companies, setCompanies] = useState<Company[]>();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const result = signedIn() ? listCompanies() : Promise.resolve({ data: [] });
    result.then(({ data }) => { if (active) setCompanies(data); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "backend_error"); });
    return () => { active = false; };
  }, []);
  return (
    <div className="shop-shell max-w-5xl space-y-5 pt-7 sm:pt-10">
      <h1 className="shop-title">{t("company_account")}</h1>
      <p className="text-sm leading-7 text-ink-soft">{t("company_subtitle")}</p>
      {error ? <ErrorNotice message={error} /> : !companies ? <RowSkeleton lines={2} /> : !signedIn() ? (
        <EmptyState icon="building" title={t("signed_out_title")} message={storePreview ? t("preview_account") : t("login_or_guest")}
          actionHref="/login?continue=company" actionLabel={t("login")} secondaryHref="/wholesale" secondaryLabel={t("wholesale_title")} />
      ) : !companies.length ? <EmptyState icon="building" title={t("no_companies")} actionHref="/wholesale" actionLabel={t("wholesale_title")} /> : (
        <div className="grid gap-4 sm:grid-cols-2">
          {companies.map((company) => (
            <article key={company.id} className="shop-panel">
              <h2 className="flex items-center gap-2 text-lg font-bold"><Icon name="building" className="text-jade-700" />{company.name}</h2>
              <ButtonLink href="/checkout" className="mt-5" variant="outline" size="sm">{t("checkout")}</ButtonLink>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
