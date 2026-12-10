"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { login } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";

export default function LoginPage() {
  const { t } = useLocale(); const router = useRouter();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null);
    try { await login(email, password); router.push("/account"); router.refresh(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6 lg:py-16">
      <header className="mb-6 text-center">
        <p className="eyebrow">{t("meta_home_title")}</p>
        <h1 className="display-title mt-2 text-3xl">{t("sign_in")}</h1>
        <p className="mt-2 text-sm text-ink-soft">{t("login_or_guest")}</p>
      </header>

      <Card tone="warm">
        <CardBody className="space-y-4">
          <form onSubmit={submit} className="space-y-4">
            <TextInput label={t("email")} type="email" required autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextInput label={t("password")} type="password" required autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
            <ErrorNotice message={error} />
            <Button type="submit" block busy={busy} busyLabel={t("loading")}>{t("login")}</Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-4 text-sm">
            <Link href="/forgot-password" className="font-medium text-jade-700 underline-offset-4 hover:underline">{t("forgot_password")}</Link>
            <p className="text-ink-soft">
              {t("no_account")} <Link href="/register" className="font-semibold text-ink underline-offset-4 hover:underline">{t("register")}</Link>
            </p>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
