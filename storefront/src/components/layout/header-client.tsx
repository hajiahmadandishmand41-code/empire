"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { useCart } from "@/components/cart-context";
import { useWishlist } from "@/components/wishlist-context";
import { SearchField } from "./search-field";
import { Brand } from "./brand";
import { Destination } from "./destination";
import { Icon, type IconName } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { LOCALES, LOCALE_LABELS, type Locale, type MessageKey } from "@/lib/i18n";
import { formatCount } from "@/lib/numbers";
import { sameOriginMedia, type Category } from "@/lib/api";
import { storePreview } from "@/lib/store-mode";
import { cx } from "@/lib/cx";

const navLinks = [
  { href: "/offers", key: "offers_title", icon: "percent" },
  { href: "/products?sort=best_selling", key: "bestsellers_title", icon: "trending" },
  { href: "/products?sort=-available_on", key: "nav_new", icon: "sparkles" },
  { href: "/wholesale", key: "nav_wholesale", icon: "package" },
  { href: "/vendors", key: "nav_vendors", icon: "store" },
  { href: "/rfq", key: "nav_rfq", icon: "quote" },
] as const;

function UtilityBar() {
  const { locale, setLocale, t } = useLocale();
  return (
    <div role="region" aria-label={t("store_preferences")} className="bg-jade-900 text-white" id="store-top">
      <div className="shop-shell flex min-h-[34px] items-center gap-3 text-[0.7rem] max-[355px]:gap-2 max-[355px]:text-[0.64rem] font-medium sm:gap-5 sm:text-xs">
        <span className="inline-flex items-center gap-2">
          <Icon name="truck" className="size-[1.15rem] shrink-0 max-[370px]:hidden" />{t("hero_trust_delivery")}
        </span>
        <span className="hidden h-3.5 w-px bg-white/30 md:block" />
        <span className="hidden items-center gap-2 md:inline-flex">
          <Icon name="wallet" className="size-[1.1rem]" />{t("hero_trust_cod")}
        </span>
        {storePreview ? (
          <Link href="/policies/preview" className="flex min-h-8 shrink-0 items-center gap-1.5 text-jade-100 hover:underline" title={t("preview_body")}>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-saffron-400" />
            {t("preview_label")}
          </Link>
        ) : null}
        <Link href="/become-seller" className="ms-auto hidden items-center gap-1.5 rounded-sm py-1.5 hover:underline sm:inline-flex">
          <Icon name="store" className="size-4" />{t("become_seller")}
        </Link>
        <span className="hidden h-3.5 w-px bg-white/30 sm:block" />
        <div className="relative ms-auto flex items-center gap-1.5 sm:ms-0">
          <Icon name="globe" className="pointer-events-none size-[1.15rem]" />
          <label htmlFor="locale-select" className="sr-only">{t("language")}</label>
          <select
            id="locale-select" value={locale}
            onChange={(event) => setLocale(event.target.value as Locale)}
            className={cx("h-[34px] appearance-none bg-transparent font-semibold focus-visible:ring-jade-300", locale === "en" ? "w-16" : "w-10")}
          >
            {LOCALES.map((value) => <option className="bg-white text-ink" key={value} value={value}>{LOCALE_LABELS[value]}</option>)}
          </select>
          <Icon name="chevronDown" className="pointer-events-none absolute end-0 size-3.5" />
        </div>
      </div>
    </div>
  );
}

function CategoryMenu({ categories, close }: { categories: Category[]; close: () => void }) {
  const { t } = useLocale();
  return (
    <div>
      <Link href="/products" onClick={close} className="flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-jade-700 hover:underline">
        <Icon name="grid" />{t("catalog_title")}<Icon name="arrowEnd" className="size-4" />
      </Link>
      <div className="mt-2 grid grid-cols-2 gap-1.5 lg:grid-cols-3 lg:gap-3">
        {categories.map((category) => {
          const artwork = sameOriginMedia(category.square_image_url || category.image_url);
          return (
            <Link key={category.id} onClick={close} href={`/products?category=${encodeURIComponent(category.id)}`}
              className="flex min-h-14 items-center gap-2 rounded-xl p-1.5 text-xs font-semibold text-ink hover:bg-paper-deep hover:text-jade-700 lg:text-sm">
              <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-paper-deep text-jade-700 lg:size-11">
                {artwork ? <Image src={artwork} alt="" fill sizes="44px" className="object-contain mix-blend-multiply" /> : <Icon name="package" />}
              </span>
              {category.name}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Count({ count }: { count: number }) {
  const { locale } = useLocale();
  return <span className="num absolute top-0.5 -end-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-jade-700 px-1 text-[0.6875rem] font-bold text-white ring-2 ring-white">{formatCount(count, locale)}</span>;
}

export function HeaderClient({ categories }: { categories: Category[] }) {
  const { locale, t } = useLocale();
  const { itemCount, session } = useCart();
  const { count: savedCount } = useWishlist();
  const pathname = usePathname();
  const params = useSearchParams();
  const search = pathname === "/products" ? params.get("q")?.trim() ?? "" : "";
  const activeRoute = pathname === "/products" && params.has("sort") ? `/products?sort=${params.get("sort")}` : pathname;
  const [menu, setMenu] = useState<"mobile" | "categories" | null>(null);
  const departments = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => setMenu(null);

  useEffect(() => {
    if (menu !== "categories") return;
    function outside(event: Event) {
      if (!departments.current?.contains(event.target as Node)) setMenu(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") { setMenu(null); trigger.current?.focus(); }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);

  const account = session ? "/account" : "/login";
  const mobileLinks: { href: string; label: MessageKey; icon: IconName; count?: number }[] = [
    { href: "/", label: "home", icon: "home" },
    { href: "/products", label: "products", icon: "grid" },
    { href: "/cart", label: "cart", icon: "cart", count: itemCount },
    { href: "/wishlist", label: "wishlist_title", icon: "heart", count: savedCount },
    { href: account, label: session ? "my_account" : "login", icon: "user" },
  ];

  const links = navLinks.map(({ href, key, icon }) => (
    <Link key={href} href={href} onClick={close} aria-current={activeRoute === href ? "page" : undefined}
      className={cx("flex min-h-11 items-center gap-2 rounded-md py-2 font-medium transition-colors hover:text-jade-700 aria-[current]:font-bold aria-[current]:text-jade-700", href === "/offers" ? "text-sale" : "text-ink-soft")}>
      <Icon name={icon} className="size-[1.15rem]" />{t(key)}
    </Link>
  ));
  return (
    <>
      <UtilityBar />
      <header className="sticky top-0 z-50 border-b border-line bg-white">
        <div className="shop-shell flex flex-wrap items-center gap-x-2 py-2.5 lg:gap-x-5 lg:py-0">
          <div className="contents lg:flex lg:w-full lg:items-center lg:gap-x-[3.25vw] lg:py-3.5">
            <button type="button" onClick={() => setMenu("mobile")} aria-label={t("menu")} aria-haspopup="dialog" className="-ms-2 flex size-11 items-center justify-center rounded-full hover:bg-paper-deep lg:hidden">
              <Icon name="menu" className="size-6" />
            </button>
            <Brand />
            <SearchField key={`${pathname}:${locale}:${search}`} initialQuery={search} className="order-last mt-2 w-full min-w-0 lg:order-none lg:mt-0 lg:max-w-[47rem] lg:flex-1" />
            <div className="ms-auto hidden shrink-0 items-center gap-3 lg:flex xl:gap-4">
              <Link href={account} className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line px-4 text-sm font-bold hover:border-jade-600 hover:text-jade-700">
                <Icon name="user" className="size-[1.3rem]" />
                {session ? t("my_account") : t("nav_sign_in")}
              </Link>
              <span className="mx-1 h-6 w-px bg-line" />
              <Link href="/wishlist" title={t("wishlist_title")} aria-label={savedCount ? t("wishlist_badge_count", { count: formatCount(savedCount, locale) }) : t("wishlist_title")} className="relative flex size-11 items-center justify-center rounded-full transition-colors hover:bg-paper-deep hover:text-jade-700">
                <Icon name="heart" className="size-6" />
                {savedCount > 0 ? <Count count={savedCount} /> : null}
              </Link>
              <Link href="/cart" title={t("cart")} aria-label={itemCount ? `${t("cart")}, ${t("cart_badge_count", { count: formatCount(itemCount, locale) })}` : t("cart")} className="relative -me-1.5 flex size-11 items-center justify-center rounded-full transition-colors hover:bg-paper-deep hover:text-jade-700">
                <Icon name="cart" className="size-[1.65rem]" />
                <Count count={itemCount} />
              </Link>
            </div>
          </div>
          <nav aria-label={t("nav_categories")} className="hidden items-center gap-x-4 text-[0.8125rem] lg:flex lg:max-xl:[&>a>svg]:hidden xl:gap-x-[min(2.1vw,2rem)] xl:text-sm">
            <div ref={departments} className="relative">
              <button ref={trigger} type="button" aria-expanded={menu === "categories"} aria-controls={menu === "categories" ? "category-menu" : undefined}
                onClick={() => setMenu(menu ? null : "categories")}
                className="flex min-h-12 items-center gap-2.5 rounded-md font-bold text-ink hover:text-jade-700">
                <Icon name="grid" className="size-5 text-jade-700" />{t("nav_departments")}
                <Icon name="chevronDown" className={cx("size-4 transition-transform", menu === "categories" && "rotate-180")} />
              </button>
              {menu === "categories" ? (
                <div id="category-menu" className="absolute start-0 top-full mt-px max-h-[70vh] w-[44rem] animate-rise overflow-auto rounded-b-2xl border border-t-0 border-line bg-white px-6 pt-3 pb-6 shadow-pop">
                  <CategoryMenu categories={categories} close={close} />
                </div>
              ) : null}
            </div>
            <span className="h-[18px] w-px bg-line" />
            {links}
          </nav>
          <Destination className="ms-auto min-w-0 max-w-[calc(100%-11rem)] sm:max-w-56 lg:max-w-44 xl:max-w-52" />
        </div>
      </header>

      <nav aria-label={t("menu")} className="store-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {mobileLinks.map(({ href, label, icon, count }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className="flex min-h-[3.875rem] flex-col items-center justify-center gap-1 rounded-md text-[0.65rem] font-semibold text-ink-soft aria-[current]:font-bold aria-[current]:text-jade-700 sm:text-xs">
            <span className="relative flex w-10 justify-center">
              <Icon name={icon} className="size-[1.375rem]" />
              {count ? <span className="absolute -top-1.5 end-1.5"><Count count={count} /></span> : null}
            </span>
            {t(label)}
          </Link>
        ))}
      </nav>
      <Sheet open={menu === "mobile"} onClose={close} title={t("menu")}>
        <div className="border-b border-line pb-4"><CategoryMenu categories={categories} close={close} /></div>
        <div className="grid gap-1 border-b border-line py-3 text-sm">{links}</div>
        <Link href="/collections" onClick={close} className="mt-2 flex min-h-11 items-center gap-2 text-sm font-semibold"><Icon name="grid" />{t("collections_title")}</Link>
        <Link href="/become-seller" onClick={close} className="flex min-h-11 items-center gap-2 text-sm font-semibold"><Icon name="store" />{t("become_seller")}</Link>
      </Sheet>
    </>
  );
}
