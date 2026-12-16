"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { formatCount, latinDigits } from "@/lib/numbers";
import type { ProductFilters, ProductSort } from "@/lib/api";
import type { MessageKey } from "@/lib/i18n";

const sorts: Record<ProductSort, MessageKey> = {
  best_selling: "sort_best_selling", "-available_on": "sort_newest", price: "sort_price_asc",
  "-price": "sort_price_desc", name: "sort_name_asc", "-name": "sort_name_desc", available_on: "sort_oldest",
};

type Props = {
  filters: ProductFilters | null;
  params: Record<string, string | string[] | undefined>;
  categoryName?: string;
  sellerName?: string;
};

function href(query: URLSearchParams) {
  return query.size ? `/products?${query}` : "/products";
}

/** The URL is the applied state. Preserve a search, vendor and repeated option
 * values across refinements. A new refinement always starts at page one. */
export function FilterPanel({ filters, params, categoryName, sellerName }: Props) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rangeError, setRangeError] = useState(false);
  const query = new URLSearchParams();
  for (const key of ["q", "seller", "sort", "category", "min", "max", "stock", "ov"]) {
    const value = params[key];
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) if (item?.trim()) query.append(key, item.trim());
  }

  const groups = filters?.filters ?? [];
  const categories = groups.find((group) => group.type === "category")?.options ?? [];
  const price = groups.find((group) => group.type === "price_range");
  const stock = groups.find((group) => group.type === "availability")?.options?.find((option) => option.id === "in_stock");
  const options = groups.filter((group) => group.type === "option");
  const available = options.flatMap((group) => group.options ?? []);
  const selected = new Set(query.getAll("ov"));
  const category = query.get("category");
  const list = query.get("sort") ?? "";
  const chips: { label: string; url: string }[] = [];
  function chip(key: string, label: string, value?: string) {
    if (!query.has(key)) return;
    const next = new URLSearchParams(query);
    next.delete(key, value);
    chips.push({ label, url: href(next) });
  }
  chip("q", query.get("q") ?? "");
  chip("seller", sellerName || t("filter_seller"));
  chip("category", categoryName || categories.find((option) => option.id === category)?.name || t("filter_category"));
  chip("stock", t("filter_in_stock_only"));
  chip("min", `${t("filter_price_min")} ${query.get("min")}`);
  chip("max", `${t("filter_price_max")} ${query.get("max")}`);
  for (const value of selected) {
    const option = available.find((item) => item.id === value);
    chip("ov", option?.label || option?.name || t("select_variant"), value);
  }
  const clear = new URLSearchParams(query);
  for (const key of ["category", "min", "max", "stock", "ov"]) clear.delete(key);
  const hasRefinements = clear.size !== query.size;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      const text = String(value).trim();
      if (text) next.append(key, key === "min" || key === "max" ? latinDigits(text) : text);
    }
    const min = next.get("min"), max = next.get("max");
    if (min && max && /^\d+$/.test(min) && /^\d+$/.test(max) && BigInt(min) > BigInt(max)) { setRangeError(true); return; }
    setRangeError(false);
    setOpen(false);
    router.push(href(next));
  }

  const row = "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1 text-sm hover:bg-paper-deep has-checked:bg-jade-50 has-checked:font-bold has-checked:text-jade-800";
  const legend = "mb-2 text-sm font-bold";
  const checkbox = "size-4 shrink-0 accent-jade-700";
  const autoApply = (event: React.ChangeEvent<HTMLInputElement>) => { if (!open) event.currentTarget.form?.requestSubmit(); };
  const form = (
    <form action="/products" method="get" onSubmit={submit} className="space-y-5">
      {[...query].map(([key, value], i) => {
        // The Store may omit a selected facet from the next response. It
        // remains active (and removable) until explicitly cleared.
        if (key === "category" && categories.length) return null;
        if (key === "min" || key === "max" || key === "stock") return null;
        if (key === "ov" && available.some((option) => option.id === value)) return null;
        return <input key={i} type="hidden" name={key} value={value} />;
      })}
      {categories.length ? (
        <fieldset className="min-w-0">
          <legend className={legend}>{t("filter_category")}</legend>
          <div className="max-h-80 space-y-0.5 overflow-y-auto">
            <label className={row}>
              <input className={checkbox} type="radio" name="category" value="" defaultChecked={!category} onChange={autoApply} />
              {t("all_categories")}
            </label>
            {category && !categories.some((entry) => entry.id === category) ? (
              <label className={row}>
                <input className={checkbox} type="radio" name="category" value={category} defaultChecked onChange={autoApply} />
                {categoryName || t("filter_category")}
              </label>
            ) : null}
            {categories.map((option) => (
              <label className={row} key={option.id}>
                <input className={checkbox} type="radio" name="category" value={option.id} defaultChecked={category === option.id} onChange={autoApply} />
                <span className="min-w-0 flex-1">{option.label || option.name}</span>
                {option.count != null && !query.has("seller") ? <span className="num text-xs text-ink-soft">{formatCount(option.count, locale)}</span> : null}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <div className="border-y border-line py-4">
        <fieldset>
          <legend className={legend}>{t("filter_price_range")}{price?.currency ? ` (${price.currency})` : ""}</legend>
          <div className="flex items-center gap-2">
            {(["min", "max"] as const).map((key) => {
              const label = key === "min" ? t("filter_price_min") : t("filter_price_max");
              return (
                <input id={`catalog-${key}`} key={key} aria-label={label} placeholder={label} name={key}
                  inputMode="numeric" pattern="[0-9۰-۹٠-٩]+" maxLength={16} defaultValue={query.get(key) ?? ""}
                  className="shop-field num text-center" onChange={() => setRangeError(false)} />
              );
            })}
          </div>
          {rangeError ? <p role="alert" className="mt-2 text-xs text-sale">{t("invalid_price_range")}</p> : null}
        </fieldset>
        <label className={`${row} mt-3`}>
          <input type="checkbox" name="stock" value="1" defaultChecked={query.has("stock", "1")} onChange={autoApply} className={checkbox} />
          <span className="flex-1">{t("filter_in_stock_only")}</span>
          {stock?.count != null && !query.has("seller") ? <span className="num text-xs text-ink-soft">{formatCount(stock.count, locale)}</span> : null}
        </label>
      </div>
      {options.map((group) => group.options?.length ? (
        <fieldset key={group.id}>
          <legend className={legend}>{group.label || group.name}</legend>
          {group.options.map((option) => (
            <label key={option.id} className={row}>
              <input type="checkbox" name="ov" value={option.id} defaultChecked={selected.has(option.id)} onChange={autoApply} className={checkbox} />
              {option.color_code ? <span className="size-4 shrink-0 rounded-full border border-line" style={{ backgroundColor: option.color_code }} /> : null}
              <span className="min-w-0 flex-1">{option.label || option.name}</span>
              {option.count != null ? <span className="num text-xs text-ink-soft">{formatCount(option.count, locale)}</span> : null}
            </label>
          ))}
        </fieldset>
      ) : null)}
      <div className="sticky -bottom-5 flex items-center gap-3 bg-white py-3 lg:static lg:py-0">
        <Button type="submit" className="flex-1">{t("filters_apply")}</Button>
        {hasRefinements ? <Link href={href(clear)} onClick={() => setOpen(false)} className="text-xs font-semibold text-jade-700 hover:underline">{t("filters_clear")}</Link> : null}
      </div>
    </form>
  );

  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 lg:col-start-2 lg:row-start-1 lg:justify-self-end">
        <Button variant="outline" className="lg:hidden" onClick={() => { setRangeError(false); setOpen(true); }} aria-haspopup="dialog" iconStart={<Icon name="sliders" />}>{t("filters_title")}</Button>
        <form action="/products" method="get" onSubmit={submit} className="flex min-w-0 items-center gap-2">
          {[...query].map(([key, value], i) => key !== "sort" && <input key={i} type="hidden" name={key} value={value} />)}
          <label htmlFor="catalog-sort" className="sr-only text-sm font-medium text-ink-soft sm:not-sr-only">{t("sort_label")}</label>
          <select id="catalog-sort" name="sort" defaultValue={list} onChange={(event) => event.currentTarget.form?.requestSubmit()}
            className="min-h-11 max-w-44 rounded-xl border border-line bg-white px-3 text-sm font-bold text-ink sm:max-w-none">
            <option value="">{t("sort_featured")}</option>
            {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
          <noscript><Button type="submit">{t("filters_apply")}</Button></noscript>
        </form>
      </div>
      {chips.length ? (
        <div className="flex flex-wrap items-center gap-2 lg:col-span-2">
          {chips.map((chip, index) => (
            <Link href={chip.url} key={index} aria-label={t("clear_filter", { value: chip.label })} className="flex min-h-9 max-w-full items-center gap-2 rounded-full bg-jade-50 px-3 text-xs font-semibold text-jade-800 hover:bg-jade-100 sm:text-sm">
              <bdi className="truncate">{chip.label}</bdi><Icon name="close" className="size-4 shrink-0" />
            </Link>
          ))}
          {chips.length > 1 ? <Link href="/products" className="px-2 text-xs font-semibold text-ink-soft hover:underline">{t("reset_filters")}</Link> : null}
        </div>
      ) : null}
      {/* A single set of fields, with native focus trapping on small screens. */}
      {open ? (
        <Sheet open onClose={() => setOpen(false)} title={t("filters_title")}>{form}</Sheet>
      ) : (
        <aside aria-label={t("filters_title")} className="hidden min-w-0 rounded-2xl border border-line bg-white p-4 lg:block xl:p-5">
          <h2 className="mb-4 flex items-center gap-2 border-b border-line pb-4 text-lg font-extrabold">
            <Icon name="sliders" className="text-jade-700" />{t("filters_title")}
          </h2>
          {form}
        </aside>
      )}
    </>
  );
}
