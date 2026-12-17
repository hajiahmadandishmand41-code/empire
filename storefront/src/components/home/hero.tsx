"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import type { MessageKey } from "@/lib/i18n";
import styles from "./hero.module.css";

const campaigns = [
  { key: "crafts", art: "weave", title: "campaign_crafts", tag: "campaign_crafts_tag", body: "campaign_crafts_body" },
  { key: "digital", art: "sound", title: "campaign_digital", tag: "campaign_digital_tag", body: "campaign_digital_body" },
  { key: "harvest", art: "harvest", title: "campaign_harvest", tag: "campaign_harvest_tag", body: "campaign_harvest_body" },
] as const;

type Slide = { art: string; title: MessageKey; tag: MessageKey; body: MessageKey; href: string; action: MessageKey };

/** The operator opts into an illustrated campaign by publishing the matching
 * collection. Without one the hero represents the store, not a fictional sale. */
export function Hero({ permalinks }: { permalinks: string[] }) {
  const { t, locale } = useLocale();
  const [selected, setSelected] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const slides: Slide[] = campaigns.filter(({ key }) => permalinks.includes(key)).map((item) => ({
    ...item, href: `/collections/${item.key}`, action: "campaign_link",
  }));
  if (!slides.length) {
    slides.push({ art: "weave", title: "hero_title", tag: "site_name", body: "hero_body", href: "/products", action: "shop_now" });
  }
  const index = selected % slides.length;
  const slide = slides[index];
  const advance = (step: number) => setSelected((index + step + slides.length) % slides.length);

  return (
    <section
      aria-label={t("campaign_region")} className={styles.banner} data-scene={slide.art}
      onTouchStart={(event) => {
        const point = event.touches[0];
        touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(event) => {
        const point = event.changedTouches[0];
        if (!touch.current || !point) return;
        const dx = point.clientX - touch.current.x;
        if (Math.abs(dx) > Math.max(55, Math.abs(point.clientY - touch.current.y))) {
          advance(Math.sign(dx) * (locale === "en" ? -1 : 1));
        }
        touch.current = null;
      }}
    >
      <div className={styles.pattern} aria-hidden="true" />
      <div className={styles.artwork}>
        <Image src={`/shop/${slide.art}.webp`} alt="" draggable={false} fill unoptimized fetchPriority="high" loading="eager" className="select-none" />
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div key={slide.art} className={`${styles.copy} animate-rise`}>
          <span className={styles.label}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
              <path d="m12 1 3.2 3.2h4.6v4.6L23 12l-3.2 3.2v4.6h-4.6L12 23l-3.2-3.2H4.2v-4.6L1 12l3.2-3.2V4.2h4.6Z" />
              <path d="m12 6.8 1.5 3.7 3.7 1.5-3.7 1.5-1.5 3.7-1.5-3.7L6.8 12l3.7-1.5z" fill="currentColor" stroke="none" />
            </svg>
            {t(slide.tag)}
          </span>
          <h1>{t(slide.title)}</h1>
          <p>{t(slide.body)}</p>
          <ButtonLink href={slide.href} variant={slide.art === "sound" ? "onDark" : "primary"} size="md" className="mt-4 gap-4 px-5 sm:mt-6 sm:min-h-12 sm:px-6 sm:text-[0.95rem]" iconEnd={<Icon name="arrowEnd" className="size-5" />}>
            {t(slide.action)}
          </ButtonLink>
        </div>
      </div>
      {slides.length > 1 ? (
        <>
          <div className="absolute end-3 bottom-3 flex gap-2 sm:end-6 sm:bottom-5">
            <button type="button" aria-label={t("campaign_prev")} className={styles.arrow} onClick={() => advance(-1)}><Icon name="chevronStart" /></button>
            <button type="button" aria-label={t("campaign_next")} className={styles.arrow} onClick={() => advance(1)}><Icon name="chevronEnd" /></button>
          </div>
          <div className="absolute start-3 bottom-3.5 flex items-center gap-0.5 rounded-full bg-white/95 px-1.5 sm:start-1/2 sm:bottom-2 sm:-translate-x-1/2 sm:bg-transparent sm:rtl:translate-x-1/2">
            {slides.map((item, i) => (
              <button type="button" key={item.art} className={styles.dot} onClick={() => setSelected(i)} aria-label={t(item.title)} aria-current={i === index} />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
