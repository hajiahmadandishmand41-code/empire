import Link from "next/link";
import Image from "next/image";
import { translator, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/ui/icons";
import { sameOriginMedia, type Category } from "@/lib/api";
import { cx } from "@/lib/cx";

const tones = ["bg-[#eaf2fa]", "bg-[#f9efe2]", "bg-[#eeedfa]", "bg-[#fbf1d9]", "bg-[#fbe9ee]", "bg-[#def4ef]", "bg-[#ffede5]", "bg-[#f6f0df]", "bg-[#f4ece7]"];

/** Category art is editorial; the target is always the API's prefixed id. */
export function CategoryRail({ categories, locale }: { categories: Category[]; locale: Locale }) {
  const t = translator(locale);
  if (!categories.length) return null;
  return (
    <section aria-labelledby="home-categories">
      <h2 id="home-categories" className="sr-only">{t("categories_title")}</h2>
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 justify-between gap-2 overflow-x-auto px-4 py-1 sm:-mx-1 sm:gap-4 sm:scroll-px-1 sm:px-1">
        {categories.map((category, index) => {
          const image = sameOriginMedia(category.square_image_url || category.image_url);
          return (
            <Link
              key={category.id} href={`/products?category=${encodeURIComponent(category.id)}`}
              className="group flex w-[5.1rem] shrink-0 snap-start flex-col items-center gap-2 rounded-xl text-center sm:w-auto sm:min-w-22 sm:flex-1 sm:gap-3"
            >
              <span className={cx("relative flex size-[4.4rem] items-center justify-center overflow-hidden rounded-full text-jade-700 transition-transform group-hover:-translate-y-1 sm:size-[clamp(4.75rem,7.35vw,6.75rem)]", tones[index % tones.length])}>
                {image ? (
                  <span className={cx("relative block size-[83%] transition-transform duration-300 group-hover:scale-105", image.startsWith("/shop/") && "mix-blend-multiply", image === "/shop/phone.webp" && "-rotate-12")}>
                    <Image src={image} alt="" fill sizes="96px" className="object-contain" />
                  </span>
                ) : <Icon name="package" className="size-8" />}
              </span>
              <span className="line-clamp-2 text-xs leading-5 font-bold text-ink group-hover:text-jade-700 xl:text-sm">{category.name}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
