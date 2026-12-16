"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/product-card";
import { Icon, type IconName } from "@/components/ui/icons";
import { useLocale } from "@/components/locale-provider";
import type { MessageKey } from "@/lib/i18n";
import type { Product } from "@/lib/api";
import { cx } from "@/lib/cx";

/** Native scrolling keeps touch/trackpad behaviour, with real boundary-aware
 * buttons for mouse and keyboard users. Each article exists exactly once. */
export function ProductSection({ products, titleKey, href, icon, id, linkLabel = "view_all" }: {
  products: Product[]; titleKey: MessageKey; href: string; icon: IconName; id: string; linkLabel?: MessageKey;
}) {
  const { locale, t } = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [prev, setPrev] = useState(false);
  const [next, setNext] = useState(false);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    function sync() {
      if (!track) return;
      const position = Math.abs(track.scrollLeft);
      setPrev(position > 2);
      setNext(position < track.scrollWidth - track.clientWidth - 2);
    }
    const observer = new ResizeObserver(sync);
    observer.observe(track);
    track.addEventListener("scroll", sync, { passive: true });
    return () => { observer.disconnect(); track.removeEventListener("scroll", sync); };
  }, [products.length, locale]);

  function move(step: number) {
    const track = ref.current;
    if (!track) return;
    const distance = (track.firstElementChild?.clientWidth ?? 0) + parseFloat(getComputedStyle(track).gap);
    track.scrollBy({
      left: (locale === "en" ? 1 : -1) * step * distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  if (!products.length) return null;
  const arrow = "grid size-9 place-items-center rounded-full border border-line text-ink hover:border-jade-600 hover:text-jade-700 disabled:opacity-35";
  return (
    <section aria-labelledby={id}>
      <div className="mb-3 flex min-h-10 items-center gap-3 sm:mb-4">
        <h2 id={id} className="flex min-w-0 items-center gap-2 text-lg font-black text-ink sm:gap-2.5 sm:text-[1.43rem]">
          <Icon name={icon} className={cx("size-6 shrink-0 sm:size-7", icon === "bolt" ? "fill-[#f47931] text-[#f47931]" : "text-jade-700")} />
          {t(titleKey)}
        </h2>
        <Link href={href} className="ms-auto inline-flex min-h-10 shrink-0 items-center gap-1 text-xs font-bold text-jade-700 hover:underline sm:text-sm">
          {t(linkLabel)} <Icon name="chevronEnd" className="size-4" />
        </Link>
        {prev || next ? (
          <div className="ms-1 hidden items-center gap-2 sm:flex">
            <button type="button" onClick={() => move(-1)} aria-label={t("previous_items")} disabled={!prev} className={arrow}><Icon name="chevronStart" className="size-[1.1rem]" /></button>
            <button type="button" onClick={() => move(1)} aria-label={t("next_items")} disabled={!next} className={arrow}><Icon name="chevronEnd" className="size-[1.1rem]" /></button>
          </div>
        ) : null}
      </div>
      <div ref={ref} className={cx(
        "no-scrollbar -mx-4 grid snap-x snap-mandatory auto-cols-[46%] grid-flow-col gap-3 overflow-x-auto scroll-px-4 px-4 py-1 sm:-mx-1 sm:auto-cols-[calc((100%-2rem)/3)] sm:gap-4 sm:scroll-px-1 sm:px-1 lg:auto-cols-[calc((100%-3rem)/4)]",
        products.length >= 5 && "xl:auto-cols-[calc((100%-4rem)/5)]",
      )}>
        {products.map((product) => (
          <div key={product.id} className="min-w-0 snap-start"><ProductCard product={product} compact /></div>
        ))}
      </div>
    </section>
  );
}
