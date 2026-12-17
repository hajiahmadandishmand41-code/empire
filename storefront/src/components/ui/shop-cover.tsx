import Image from "next/image";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Full-bleed editorial covers for collection and trade landings. Only the
 * store's unlettered artwork is directional, never real merchant media. */
export function ShopCover({ title, image, body, children }: {
  title: string; image?: string | null; body?: string | null; children?: ReactNode;
}) {
  return (
    <header className="relative isolate mb-7 flex min-h-44 items-center overflow-hidden rounded-2xl bg-jade-950 px-5 py-7 text-white sm:rounded-3xl sm:px-10 sm:py-9 lg:min-h-56 lg:px-14">
      {image ? (
        <div className="absolute inset-y-0 end-0 -z-20 w-full sm:w-[66%]">
          <Image alt="" src={image} fill loading="eager" sizes="(max-width: 640px) 100vw, 66vw" className={cx("object-cover object-[center_59%]", image.startsWith("/shop/") && "ltr:-scale-x-100")} />
        </div>
      ) : null}
      <span className="absolute inset-0 -z-10 bg-linear-to-r from-jade-950 via-jade-950/85 to-jade-950/50 sm:from-30% sm:to-transparent sm:to-80% rtl:bg-linear-to-l" />
      <span className="absolute inset-y-0 start-0 -z-10 w-28 bg-[url('/shop/weave-line.svg')] opacity-15 [mask-image:linear-gradient(to_right,black,transparent)] rtl:-scale-x-100" />
      <div className="min-w-0 sm:max-w-[56%]">
        <h1 className="text-balance text-2xl leading-snug font-extrabold tracking-tight sm:text-3xl lg:text-4xl">{title}</h1>
        {body ? <p className="mt-2 max-w-xl text-sm leading-7 text-white/90 lg:mt-3 lg:text-base lg:leading-8">{body}</p> : null}
        {children ? <div className="mt-5 flex flex-wrap items-center gap-3">{children}</div> : null}
      </div>
    </header>
  );
}
