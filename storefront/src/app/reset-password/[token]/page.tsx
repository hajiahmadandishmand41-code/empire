"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { resetPassword } from "@/lib/api";
import { storePreview } from "@/lib/store-mode";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";

/** Set a new password from a reset link.
 *
 * The token lives in the URL, which is where the emailed link puts it, so the
 * page never asks the buyer to copy it into a box — it is shown read-only for
 * the case where the link was pasted into a message and the buyer wants to
 * check it. A rejected or expired token is an ordinary error with the form
 * still on screen, because the usual fix is to request a fresh link. */
export default function ResetPasswordPage() {
  const { t } = useLocale();
  const router = useRouter();
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === "string" ? params.token : "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = confirmation.length > 0 && password !== confirmation;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (storePreview) return;

    if (password !== confirmation) { setError(t("passwords_do_not_match")); return; }
    setBusy(true); setError(null);
    try { await resetPassword(token, password, confirmation); setDone(true); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6 lg:py-16">
      <header className="mb-6 text-center">
        <p className="eyebrow">{t("forgot_password")}</p>
        <h1 className="display-title mt-2 text-3xl">{t("reset_password_title")}</h1>
        <p className="mt-2 text-sm text-ink-soft">{t("reset_password_body")}</p>
      </header>

      <Card tone="warm">
        <CardBody className="space-y-4">
          {storePreview ? <InlineNotice tone="warning">{t("preview_account")}</InlineNotice> : done ? (
            <>
              <InlineNotice tone="jade" testId="reset-success" title={t("reset_success")}>
                {t("login")}
              </InlineNotice>
              <Button block onClick={() => router.push("/login")}>{t("login")}</Button>
            </>
          ) : (
            <form onSubmit={submit} className="space-y-4" data-testid="reset-password-form">
              <TextInput label={t("reset_token_label")} value={token} readOnly dir="ltr" className="font-mono text-xs" />
              <TextInput label={t("password")} type="password" required minLength={8} autoComplete="new-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
              <TextInput
                label={t("password_confirm")}
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                dir="ltr"
                value={confirmation}
                invalid={mismatch}
                error={mismatch ? t("passwords_do_not_match") : undefined}
                onChange={(e) => setConfirmation(e.target.value)}
              />
              <ErrorNotice message={error} />
              <Button type="submit" block busy={busy} busyLabel={t("loading")} disabled={!token}>{t("reset_submit")}</Button>
            </form>
          )}

          <p className="border-t border-line/70 pt-4 text-center text-sm text-ink-soft">
            <Link href="/forgot-password" className="font-semibold text-ink underline-offset-4 hover:underline">{t("reset_send")}</Link>
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
