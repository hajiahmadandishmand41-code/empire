"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { SaveButton } from "@/components/product/save-button";
import { Icon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/sheet";
import { productImage, sameOriginMedia, type Product, type Variant } from "@/lib/api";
import { formatCount } from "@/lib/numbers";
import { cx } from "@/lib/cx";

/** Product artwork is never mirrored, even in RTL. Put the selected option's
 * media first and deduplicate the shared variant/product images by URL. */
function gallery(product: Product, variant?: Variant) {
  const urls = new Map<string, string>();
  for (const item of [...variant?.media ?? [], ...product.media ?? []]) {
    const src = sameOriginMedia(item.xlarge_url || item.large_url || item.medium_url || item.original_url || item.small_url);
    if (src && !urls.has(src)) urls.set(src, item.alt || product.name);
  }
  if (!urls.size) {
    const fallback = sameOriginMedia(variant?.thumbnail_url) || productImage(product, "hero");
    if (fallback) urls.set(fallback, product.name);
  }
  return Array.from(urls, ([src, alt]) => ({ src, alt }));
}

export function Gallery({ product, variant }: { product: Product; variant?: Variant }) {
  const { t, locale } = useLocale();
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const images = gallery(product, variant);
  const index = Math.min(images.length - 1, active);
  const current = images[index];
  const step = locale === "en" ? 1 : -1;
  const change = (delta: number) => setActive((index + delta + images.length) % images.length);
  const counter = (i: number) => t("image_counter", { index: formatCount(i + 1, locale), total: formatCount(images.length, locale) });
  const swipe = {
    onTouchStart(event: React.TouchEvent) {
      const point = event.touches[0];
      touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
    },
    onTouchEnd(event: React.TouchEvent) {
      const point = event.changedTouches[0];
      if (!touch.current || !point || images.length < 2) return;
      const delta = touch.current.x - point.clientX;
      if (Math.abs(delta) > Math.max(48, Math.abs(point.clientY - touch.current.y))) change(step * Math.sign(delta));
      touch.current = null;
    },
  };
  const control = "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-jade-700 hover:text-jade-700";

  return (
    <section className="min-w-0" aria-label={t("gallery_label")}>
      <div {...swipe} className="relative isolate aspect-[1.14] max-h-[34rem] w-full touch-pan-y overflow-hidden rounded-2xl bg-[#f7f8f8] sm:rounded-3xl md:aspect-square">
        {current ? (
          <button type="button" className="group absolute inset-0 cursor-zoom-in rounded-2xl focus-visible:ring-inset" aria-label={t("gallery_zoom")} onClick={() => setOpen(true)}>
            <Image key={current.src} src={current.src} alt={current.alt} fill loading="eager"
              sizes="(max-width: 767px) 95vw, (max-width: 1320px) 46vw, 640px"
              className={cx("animate-fade-in object-contain transition-transform duration-500 group-hover:scale-105", current.src.startsWith("/shop/") && "p-[7%] mix-blend-multiply")} />
            <span className={cx(control, "absolute end-3 bottom-3 sm:end-5 sm:bottom-5")}><Icon name="zoom" className="size-6" /></span>
          </button>
        ) : (
          <span className="grid h-full place-items-center text-ink-soft/40"><Icon name="package" className="size-20" /></span>
        )}
        <SaveButton product={product} variant={variant} image={current?.src ?? null} className="absolute end-3 top-3 border border-line bg-white sm:end-5 sm:top-5" />
        {images.length > 1 ? <span aria-live="polite" className="absolute bottom-4 start-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink-soft sm:bottom-6 sm:start-6">{counter(index)}</span> : null}
      </div>
      {images.length > 1 ? (
        <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto p-1">
          {images.map((image, i) => (
            <button key={image.src} type="button" aria-label={counter(i)} aria-pressed={index === i} onClick={() => setActive(i)}
              className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-line hover:border-jade-600 aria-pressed:border-jade-700 aria-pressed:ring-1 aria-pressed:ring-jade-700 sm:size-20">
              <Image src={image.src} alt="" fill loading={i === 0 ? "eager" : "lazy"} sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}
      {current ? (
        <Modal open={open} onClose={() => setOpen(false)} title={t("gallery_label")} className="m-auto h-[91dvh] w-[94vw] max-w-6xl rounded-2xl"
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") change(step);
            if (event.key === "ArrowLeft") change(-step);
          }}>
          <div className="flex h-full flex-col gap-2 p-3 sm:p-5">
            <div className="flex items-center gap-4">
              <h2 className="ms-1 min-w-0 flex-1 truncate font-bold">{product.name}</h2>
              <button type="button" className={control} aria-label={t("close")} onClick={() => setOpen(false)}><Icon name="close" /></button>
            </div>
            <div className="relative min-h-0 flex-1" {...swipe}>
              <Image src={current.src} fill alt={current.alt} sizes="(max-width: 1220px) 94vw, 1152px" className="object-contain" />
            </div>
            {images.length > 1 ? (
              <div className="flex items-center justify-center gap-5">
                <button type="button" className={control} aria-label={t("image_prev")} onClick={() => change(-1)}><Icon name="chevronStart" /></button>
                <span aria-live="polite" className="text-sm font-bold">{counter(index)}</span>
                <button type="button" className={control} aria-label={t("image_next")} onClick={() => change(1)}><Icon name="chevronEnd" /></button>
              </div>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </section>
  );
}
