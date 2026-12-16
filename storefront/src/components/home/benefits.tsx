import { translator, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/ui/icons";

const benefits = [
  { title: "benefit_verified_title", icon: "shield" },
  { title: "benefit_wholesale_title", icon: "package" },
  { title: "benefit_cod_title", icon: "wallet" },
  { title: "benefit_support_title", icon: "truck" },
] as const;

export function Benefits({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <section aria-label={t("benefits_title")}>
      <ul className="grid grid-cols-2 gap-5 lg:grid-cols-4 lg:divide-x lg:divide-line">
        {benefits.map((benefit) => (
          <li key={benefit.title} className="flex flex-col items-center justify-center gap-3 text-center text-xs font-bold sm:text-sm md:flex-row">
            <Icon name={benefit.icon} className="size-8 shrink-0 text-jade-700" strokeWidth={1.5} />
            {t(benefit.title)}
          </li>
        ))}
      </ul>
    </section>
  );
}
