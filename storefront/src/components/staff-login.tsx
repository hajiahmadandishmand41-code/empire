"use client";

import { useState } from "react";
import { storePreview } from "@/lib/store-mode";
import { InlineNotice } from "@/components/ui/states";
import { staffLogin, type StaffAudience } from "@/lib/staff-api";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";

/** Sign-in gate for the two staff surfaces.
 *
 * Same form, two audiences, because the credentials are the same account and
 * only the token audience differs — offering a separate layout per panel would
 * imply a separate login that does not exist. */
export function StaffLogin({ audience, onSuccess }: { audience: StaffAudience; onSuccess: () => void }) {
  const { t } = useLocale();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null);
    try { await staffLogin(audience, email, password); onSuccess(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  if (storePreview) return <InlineNotice tone="warning">{t("preview_account")}</InlineNotice>;

  return (
    <Card as="section" className="mx-auto max-w-md" tone="warm">
      <CardBody className="space-y-5">
        <div>
          <p className="eyebrow">{audience === "admin" ? t("admin_dashboard") : t("seller_panel")}</p>
          <h2 className="display-title mt-2 text-2xl">{audience === "admin" ? t("admin_login") : t("seller_login")}</h2>
        </div>
        <form onSubmit={submit} className="space-y-4" data-testid={`${audience}-login`}>
          <TextInput label={t("email")} type="email" required autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextInput type="password" label={t("password")} required autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
          <ErrorNotice message={error} />
          <Button type="submit" block busy={busy} busyLabel={t("loading")}>{t("login")}</Button>
        </form>
      </CardBody>
    </Card>
  );
}
