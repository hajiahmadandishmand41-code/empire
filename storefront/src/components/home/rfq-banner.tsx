import { translator, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/ui/icons";
import { ButtonLink } from "@/components/ui/button";

export function RfqBanner({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <section aria-labelledby="home-rfq" className="relative isolate flex flex-col items-start gap-6 overflow-hidden rounded-2xl bg-jade-900 p-7 text-white sm:p-10 lg:flex-row lg:items-center lg:justify-between">
      <div aria-hidden="true" className="absolute inset-y-0 end-0 -z-10 w-1/2 bg-[url('/shop/weave-line.svg')] mask-l-from-0% opacity-40 rtl:rotate-180" />
      <div className="max-w-2xl">
        <h2 id="home-rfq" className="text-xl leading-9 font-extrabold sm:text-2xl">{t("rfq_banner_title")}</h2>
        <p className="mt-2 text-sm leading-7 text-jade-100 sm:text-base">{t("rfq_banner_body")}</p>
      </div>
      <ButtonLink variant="onDark" href="/rfq" iconEnd={<Icon name="arrowEnd" />}>{t("rfq_banner_cta")}</ButtonLink>
    </section>
  );
}
