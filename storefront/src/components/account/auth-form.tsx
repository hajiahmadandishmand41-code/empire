"use client";

import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCart } from "@/components/cart-context";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, TextInput, fieldClasses } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { InlineNotice } from "@/components/ui/states";
import { login, register } from "@/lib/api";
import { latinDigits } from "@/lib/numbers";
import { storePreview } from "@/lib/store-mode";

function Password({ name, create }: { name: "password" | "password_confirmation"; create: boolean }) {
  const { t } = useLocale();
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Field label={t(name === "password" ? "password" : "password_confirm")} htmlFor={id} required>
      <div className="relative" dir="ltr">
        <input id={id} name={name} type={visible ? "text" : "password"} required autoComplete={create ? "new-password" : "current-password"} className={fieldClasses("md", false, "pe-12")} />
        <button type="button" className="absolute inset-y-0 end-0 grid size-11 place-items-center rounded-xl text-ink-soft hover:text-jade-700"
          onClick={() => setVisible(!visible)} aria-label={visible ? t("hide_password") : t("show_password")} aria-pressed={visible}>
          <Icon name="eye" />
        </button>
      </div>
    </Field>
  );
}

// Only internal destinations and known parameters can be carried through login.
function authLinks(params: URLSearchParams) {
  const destination = params.get("continue");
  if (destination === "company") return { redirect: "/company", suffix: "?continue=company" };
  if (destination !== "rfq") return { redirect: "/account", suffix: "" };
  const quote = new URLSearchParams();
  for (const key of ["variant", "quantity"]) {
    const value = params.get(key);
    if (value) quote.set(key, value);
  }
  const redirect = quote.size ? `/rfq?${quote}` : "/rfq";
  quote.set("continue", "rfq");
  return { redirect, suffix: `?${quote}` };
}

export function AuthForm({ create = false }: { create?: boolean }) {
  const { t } = useLocale();
  const router = useRouter();
  const { redirect, suffix } = authLinks(useSearchParams());
  const { refreshCart, refreshSession } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (storePreview || busy) return;
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) || "");
    const password = value("password");
    const email = value("email").trim();
    if (create && password !== value("password_confirmation")) {
      setError(t("passwords_do_not_match"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (create) {
        await register({
          email, password, password_confirmation: value("password_confirmation"),
          first_name: value("first_name").trim(), last_name: value("last_name").trim(), phone: latinDigits(value("phone").trim()),
        });
      } else { await login(email, password); }
      refreshSession();
      await refreshCart();
      router.replace(redirect);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "action_error");
      setBusy(false);
    }
  }

  return (
    <div className="shop-shell pt-6 sm:pt-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-white lg:grid-cols-[1.15fr_1fr]">
        <section className="mx-auto w-full max-w-xl px-5 py-7 sm:p-10 lg:p-12">
          <h1 className="shop-title">{create ? t("register") : t("signed_out_title")}</h1>
          <p className="mt-2 text-sm leading-7 text-ink-soft">{create ? t("register_intro") : t("account_intro")}</p>
          {storePreview ? <InlineNotice tone="warning" className="mt-4">{t("preview_account")}</InlineNotice> : null}
          <form method="post" onSubmit={submit} className="mt-6">
            <fieldset className="min-w-0 space-y-4" disabled={storePreview || busy}>
              {create ? (
                <div className="grid grid-cols-2 gap-3">
                  <TextInput label={t("first_name")} name="first_name" required autoComplete="given-name" />
                  <TextInput label={t("last_name")} name="last_name" required autoComplete="family-name" />
                </div>
              ) : null}
              <TextInput label={t("email")} name="email" type="email" dir="ltr" autoComplete="email" required />
              {create ? <TextInput label={t("phone_label")} name="phone" type="tel" dir="ltr" autoComplete="tel" required /> : null}
              <Password name="password" create={create} />
              {create ? <Password name="password_confirmation" create /> : null}
              <ErrorNotice message={error} />
              <Button type="submit" block size="lg" busy={busy} disabled={storePreview} busyLabel={t("loading")}>{create ? t("register") : t("login")}</Button>
            </fieldset>
          </form>
          <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
            {!create ? <Link href="/forgot-password" className="font-medium text-jade-700 hover:underline">{t("forgot_password")}</Link> : null}
            <p className="text-ink-soft">
              {create ? t("already_have_account") : t("no_account")} <Link href={`${create ? "/login" : "/register"}${suffix}`} className="font-bold text-jade-700 hover:underline">{create ? t("login") : t("register")}</Link>
            </p>
          </div>
          <ButtonLink href="/products" block className="mt-6" variant="outline" iconEnd={<Icon name="arrowEnd" />}>{t("account_browse")}</ButtonLink>
        </section>
        <div className="relative isolate hidden min-h-[31rem] overflow-hidden bg-jade-950 lg:block">
          <Image src="/shop/weave.webp" alt="" fill loading="eager" unoptimized className="-z-20 object-cover object-[22%_center]" />
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-jade-950 via-jade-950/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 space-y-4 p-10 text-white">
            <h2 className="text-balance text-3xl leading-relaxed font-extrabold">{t("hero_title")}</h2>
            <p className="text-sm leading-7">{t("hero_body")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
