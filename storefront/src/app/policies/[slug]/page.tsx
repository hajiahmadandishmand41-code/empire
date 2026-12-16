import { notFound } from "next/navigation";
import { Breadcrumbs, breadcrumbJsonLd } from "@/components/ui/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { JsonLd, buildMetadata } from "@/lib/seo";
import { currentLocale } from "@/lib/locale-server";
import { translator } from "@/lib/i18n";
import { formatDate } from "@/lib/numbers";
import { SITE, formatPhone } from "@/lib/site";
import { SpreeApiError, getPolicy, listPolicies, type Policy } from "@/lib/api";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await currentLocale();
  const t = translator(locale);
  try {
    const policy = await getPolicy(slug, locale);
    return buildMetadata({
      locale,
      title: policy.name,
      description: policy.body?.slice(0, 160) || t("policies_subtitle"),
      path: `/policies/${policy.slug}`,
    });
  } catch {
    return buildMetadata({ locale, title: t("meta_not_found_title"), path: `/policies/${slug}`, noIndex: true });
  }
}

/** A single store policy (terms, privacy, returns, shipping). */
export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await currentLocale();
  const t = translator(locale);

  let policy: Policy;
  try {
    policy = await getPolicy(slug, locale);
  } catch (cause) {
    if (cause instanceof SpreeApiError && cause.status === 404) notFound();
    throw cause;
  }

  let siblings: Policy[] = [];
  try {
    siblings = (await listPolicies(locale)).data.filter((item) => item.slug !== policy.slug).slice(0, 8);
  } catch {
    siblings = [];
  }

  const { phone, email } = SITE.contact;
  const crumbs = [
    { label: t("home"), href: "/" },
    { label: t("policies_title"), href: "/policies" },
    { label: policy.name },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <JsonLd data={breadcrumbJsonLd(crumbs, SITE.url)} />
      <Breadcrumbs items={crumbs} className="mb-5" />

      <div className={siblings.length ? "grid gap-6 lg:grid-cols-[1fr_16rem] lg:items-start" : undefined}>
        <article>
          <Card>
            <header className="border-b border-line/60 px-5 py-5 sm:px-7">
              <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{policy.name}</h1>
              {policy.updated_at ? (
                <p className="num mt-2 flex items-center gap-1.5 text-xs text-ink-soft">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {t("policy_updated", { date: formatDate(policy.updated_at, locale) })}
                </p>
              ) : null}
            </header>

            <div className="px-5 py-6 sm:px-7">
              {policy.body ? (
                /** `body_html` is merchant-authored and deliberately not
                 * injected: rendering untrusted HTML here would be a stored-XSS
                 * path onto every page that links to a policy. The plain-text
                 * body preserves the document, including its paragraph breaks. */
                <div className="max-w-none whitespace-pre-line text-sm leading-8 text-gray-700">{policy.body}</div>
              ) : (
                <p className="text-sm leading-8 text-ink-soft">{t("policy_no_body")}</p>
              )}
            </div>
          </Card>

          {phone || email ? (
            <Card className="mt-4 p-5 sm:p-6">
              <h2 className="text-sm font-bold text-ink">{t("policy_questions_title")}</h2>
              <p className="mt-1.5 text-sm leading-7 text-ink-soft">{t("policy_questions_body")}</p>
              <div dir="ltr" className="mt-4 flex flex-wrap gap-3 text-sm rtl:justify-end">
                {phone ? (
                  <a href={`tel:${phone}`} className="num inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 font-semibold text-ink hover:bg-jade-50">
                    <Icon name="phone" className="size-4 text-jade-700" />{formatPhone(locale, phone)}
                  </a>
                ) : null}
                {email ? (
                  <a href={`mailto:${email}`} className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 font-semibold text-ink hover:bg-jade-50">
                    <Icon name="mail" className="size-4 text-jade-700" />{email}
                  </a>
                ) : null}
              </div>
            </Card>
          ) : <ButtonLink href="/products" className="mt-5" iconEnd={<Icon name="arrowEnd" />}>{t("continue_shopping")}</ButtonLink>}
        </article>

        {siblings.length ? (
          <aside className="lg:sticky lg:top-32">
            <Card>
              <h2 className="border-b border-line/60 px-4 py-3 text-sm font-bold text-ink">{t("policies_title")}</h2>
              <ul className="px-2 py-2">
                {siblings.map((item) => (
                  <li key={item.id}>
                    <a href={`/policies/${item.slug}`} className="block rounded-lg px-2.5 py-2 text-sm text-ink-soft transition-colors hover:bg-navy-900/5 hover:text-ink">
                      {item.name}
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
