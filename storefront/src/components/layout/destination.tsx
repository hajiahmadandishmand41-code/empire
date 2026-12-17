"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { Icon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ErrorNotice } from "@/components/error-notice";
import { listProvinces, type Province } from "@/lib/api";
import { preferredProvince, rememberProvince } from "@/lib/destination";

export function Destination({ className }: { className?: string }) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [selected, setSelected] = useState<Province>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    listProvinces().then(({ data }) => {
      if (cancelled) return;
      if (!data.length) { setFailed(true); return; }
      setFailed(false);
      setProvinces([...data].sort((a, b) => a.name.localeCompare(b.name, locale)));
      setSelected(preferredProvince(data));
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [locale, attempt]);

  function select(province?: Province) {
    rememberProvince(province);
    setSelected(province);
    setOpen(false);
  }
  const matches = provinces.filter((entry) => [entry.name, entry.name_dari, entry.name_english]
    .some((name) => name?.toLowerCase().includes(query.trim().toLowerCase())));

  return (
    <div className={className}>
      <button type="button" aria-haspopup="dialog" onClick={() => { setQuery(""); setOpen(true); }} className="flex min-h-11 max-w-full items-center gap-1 rounded-md text-xs font-semibold text-ink-soft hover:text-jade-700 sm:gap-2 sm:text-sm">
        <Icon name="pin" className="size-5 shrink-0 text-jade-700" />
        <span className="truncate" title={selected?.name}>
          {selected ? <><span className="sm:hidden">{selected.name}</span><span className="hidden sm:inline">{t("nav_destination", { province: selected.name })}</span></> : (
            <><span className="min-[355px]:hidden">{t("province")}</span><span className="max-[355px]:hidden">{t("nav_location")}</span></>
          )}
        </span>
        <Icon name="chevronDown" className="size-4 shrink-0 max-[355px]:hidden" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("nav_location")} side="end">
        <p className="mb-4 text-sm leading-7 text-ink-soft">{t("province_prompt")}</p>
        {failed ? (
          <ErrorNotice message="backend_error" onRetry={() => { setFailed(false); setAttempt(attempt + 1); }} />
        ) : !provinces.length ? <Spinner /> : (
          <>
            <input type="search" placeholder={t("province_search")} aria-label={t("province_search")} value={query} onChange={(e) => setQuery(e.target.value)} className="h-12 w-full rounded-xl bg-paper-deep px-4 text-base" />
            {selected ? <button type="button" className="mt-3 flex items-center gap-2 rounded-lg bg-jade-50 px-3 py-2 text-sm text-jade-800" onClick={() => select()}>{selected.name}<Icon name="close" title={t("province_clear")} /></button> : null}
            <ul className="mt-3 divide-y divide-line">
              {matches.map((province) => (
                <li key={province.id}>
                  <button type="button" aria-pressed={selected?.code === province.code} className="flex min-h-12 w-full items-center justify-between px-2 text-sm font-medium hover:bg-paper-deep aria-pressed:text-jade-700" onClick={() => select(province)}>
                    {province.name}{selected?.code === province.code ? <Icon name="check" /> : null}
                  </button>
                </li>
              ))}
            </ul>
            {!matches.length ? <p role="status" className="mt-4 text-sm text-ink-soft">{t("search_no_results")}</p> : null}
          </>
        )}
      </Sheet>
    </div>
  );
}
