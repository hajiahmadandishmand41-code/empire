"use client";

import { useState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/lib/api";
import { storePreview } from "@/lib/store-mode";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";

/** Request a reset link.
 *
 * The confirmation is deliberately identical whether or not the address has an
 * account: a different message for an unknown email would turn this form into
 * a way to test which customers a store has. */
export default function ForgotPasswordPage() {
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (storePreview) return;
    setBusy(true); setError(null);
    try { await requestPasswordReset(email.trim()); setSent(true); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6 lg:py-16">
      <header className="mb-6 text-center">
        <p className="eyebrow">{t("forgot_password")}</p>
        <h1 className="display-title mt-2 text-3xl">{t("reset_password_title")}</h1>
        <p className="mt-2 text-sm text-ink-soft">{t("forgot_password_body")}</p>
      </header>

      <Card tone="warm">
        <CardBody className="space-y-4">
          {storePreview ? <InlineNotice tone="warning">{t("preview_account")}</InlineNotice> : sent ? (
            <InlineNotice tone="jade" testId="reset-sent">
              {t("reset_sent")}
            </InlineNotice>
          ) : (
            <form onSubmit={submit} className="space-y-4" data-testid="forgot-password-form">
              <TextInput label={t("email")} type="email" required autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
              <ErrorNotice message={error} />
              <Button type="submit" block busy={busy} busyLabel={t("loading")}>{t("reset_send")}</Button>
            </form>
          )}

          <p className="border-t border-line/70 pt-4 text-center text-sm text-ink-soft">
            <Link href="/login" className="font-semibold text-ink underline-offset-4 hover:underline">{t("login")}</Link>
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
