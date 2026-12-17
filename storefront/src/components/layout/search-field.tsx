"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { listProducts, productImage, type Product } from "@/lib/api";
import { formatAmount } from "@/lib/currency";
import { cx } from "@/lib/cx";

/** A progressively enhanced GET form. Suggestions stay small, cancellable,
 * keyboard-navigable and tied to the focused query, even on a slow connection. */
export function SearchField({ initialQuery, className }: { initialQuery: string; className?: string }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState(initialQuery);
  const [results, setResults] = useState<Product[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(-1);
  const query = term.trim();
  const href = query ? `/products?q=${encodeURIComponent(query)}` : "/products";

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable], dialog")) return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    if (!open || query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setBusy(true);
      listProducts({ search: query, limit: 5 }, { signal: controller.signal, locale })
        .then((page) => { if (!controller.signal.aborted) setResults(page.data); })
        .catch(() => { if (!controller.signal.aborted) setResults(null); })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, query, locale]);

  function close() {
    setOpen(false);
    setActive(-1);
    setBusy(false);
  }

  function change(next: string) {
    if (next.trim() !== query) setResults(null);
    setTerm(next);
    setOpen(true);
    setBusy(false);
    setActive(-1);
  }

  const expanded = open && results !== null;
  function handleKeys(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && open) { event.preventDefault(); close(); return; }
    if (!results?.length || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    setOpen(true);
    const count = results.length + 1;
    const next = event.key === "ArrowDown" ? (active + 1) % count : active <= 0 ? count - 1 : active - 1;
    setActive(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div className={cx("relative z-10", className)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
      <form role="search" action="/products" method="get" onSubmit={(event) => {
        event.preventDefault();
        const product = expanded && results[active];
        close();
        input.current?.blur();
        router.push(product ? `/products/${product.slug}` : href);
      }}>
        <div className="flex h-11 items-center rounded-xl border border-transparent bg-paper-deep pe-3.5 transition-colors focus-within:border-jade-600 focus-within:bg-white lg:h-12">
          <button type="submit" aria-label={t("search_submit")} className="flex h-full w-12 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:text-jade-700">
            {busy ? <Spinner className="size-5" /> : <Icon name="search" className="size-[1.35rem]" />}
          </button>
          <input
            ref={input} type="search" name="q" value={term} autoComplete="off" enterKeyHint="search"
            onChange={(event) => change(event.target.value)} onKeyDown={handleKeys} onFocus={() => setOpen(true)}
            role="combobox" aria-label={t("search")} aria-expanded={expanded} aria-autocomplete="list"
            aria-controls={expanded ? listId : undefined} aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
            placeholder={t("search_placeholder")}
            className="h-full min-w-0 flex-1 bg-transparent pe-2 text-base font-medium placeholder:text-[#697471] focus-visible:ring-0 focus-visible:outline-0 lg:text-sm [&::-webkit-search-cancel-button]:appearance-none"
          />
          {term ? (
            <button type="button" aria-label={t("search_clear")} className="flex h-full w-9 items-center justify-center rounded-lg text-ink-soft hover:text-jade-700" onClick={() => { change(""); input.current?.focus(); }}>
              <Icon name="close" />
            </button>
          ) : <kbd aria-hidden="true" className="hidden size-6 items-center justify-center rounded-md border border-[#d9dfde] bg-white text-xs text-ink-soft lg:inline-flex">/</kbd>}
        </div>
      </form>
      {expanded ? (
        <div className="absolute inset-x-0 top-full mt-2 max-h-[60dvh] animate-rise overflow-y-auto rounded-xl border border-line bg-white shadow-pop" onMouseDown={(event) => event.preventDefault()}>
          {!results.length ? <p role="status" className="px-4 py-4 text-sm text-ink-soft">{t("search_no_results")}</p> : null}
          <ul id={listId} role="listbox" aria-label={t("search_suggestions")}>
            {results.map((product, index) => {
              const src = productImage(product, "thumb");
              return (
                <li id={`${listId}-${index}`} key={product.id} role="option" aria-selected={index === active} className="aria-selected:bg-paper-deep">
                  <Link href={`/products/${product.slug}`} tabIndex={-1} onClick={close} onMouseEnter={() => setActive(index)} className="flex items-center gap-3 px-4 py-3 text-start">
                    <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-paper-deep text-ink-soft">
                      {src ? <Image src={src} alt="" fill sizes="48px" className="object-contain mix-blend-multiply" /> : <Icon name="package" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{product.name}</span>
                      <span className="num text-xs font-bold text-jade-700">{formatAmount(product.price?.amount, product.price?.currency, locale)}</span>
                    </span>
                    <Icon name="chevronEnd" className="size-4 shrink-0 text-ink-soft" />
                  </Link>
                </li>
              );
            })}
            <li role="option" id={`${listId}-${results.length}`} aria-selected={active === results.length} className="border-t border-line aria-selected:bg-paper-deep">
              <Link tabIndex={-1} href={href} onClick={close} onMouseEnter={() => setActive(results.length)} className="flex min-h-12 items-center justify-between gap-2 px-4 text-sm font-bold text-jade-700">
                <span className="truncate">{t("search_view_results", { term: query })}</span><Icon name="arrowEnd" className="size-5 shrink-0" />
              </Link>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}
