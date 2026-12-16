import Link from "next/link";
import Image from "next/image";
import { translator, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/ui/icons";
import { sameOriginMedia, type Collection } from "@/lib/api";
import { cx } from "@/lib/cx";

export function CollectionBanners({ collections, locale }: { collections: Collection[]; locale: Locale }) {
  const t = translator(locale);
  if (!collections.length) return null;
  return (
    <section aria-label={t("collections_title")} className={cx("grid gap-4", collections.length > 1 && "sm:grid-cols-2", collections.length === 3 && "lg:grid-cols-3")}>
      {collections.map((collection) => {
        const image = sameOriginMedia(collection.image_url || collection.square_image_url);
        return (
          <Link key={collection.id} href={`/collections/${collection.permalink}`} className="group relative isolate flex min-h-48 items-center overflow-hidden rounded-2xl bg-jade-950 px-6 text-white lg:min-h-56 lg:px-9">
            {image ? (
              <Image src={image} alt="" fill sizes="(max-width: 640px) 100vw, 50vw" className={cx("-z-20 object-cover transition-transform duration-500 group-hover:scale-105", image.startsWith("/shop/") && "ltr:-scale-x-100 ltr:group-hover:-scale-x-105")} />
            ) : null}
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-black/75 via-black/40 to-transparent rtl:bg-linear-to-l" />
            <div className="max-w-[65%]">
              <h2 className="text-xl font-extrabold lg:text-2xl">{collection.name}</h2>
              <span className="mt-5 inline-flex items-center gap-3 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-ink group-hover:bg-jade-50">
                {t("campaign_link")} <Icon name="arrowEnd" className="size-4" />
              </span>
            </div>
          </Link>
        );
      })}
    </section>
  );
}
