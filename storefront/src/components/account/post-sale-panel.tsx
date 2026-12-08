"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  SpreeApiError, createClaim, createReturn, listClaims, listPostSaleReasons, listPostSaleUnits, listReturns,
  type Order, type PostSaleClaim, type PostSaleReasons, type PostSaleReturn, type PostSaleUnit,
} from "@/lib/api";
import { formatCount } from "@/lib/numbers";
import { useLocale } from "@/components/locale-provider";
import { ErrorNotice } from "@/components/error-notice";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, DataRow } from "@/components/ui/card";
import { Select, TextArea } from "@/components/ui/field";
import { EmptyState, InlineNotice } from "@/components/ui/states";
import { Price } from "@/components/ui/price";

/** What kind of post-sale request this panel is opened for. `return` sends
 * goods back for money; `claim` reports a damaged, missing or wrong item. They
 * are two native Spree records with two separate workflows, so they are two
 * tabs and never one form. */
type Mode = "return" | "claim";

const RETURN_TONES: Record<string, BadgeTone> = { requested: "saffron", approved: "navy", received: "navy", refunded: "jade", canceled: "gray" };
const CLAIM_TONES: Record<string, BadgeTone> = { open: "saffron", approved: "navy", resolved: "jade", denied: "red", canceled: "gray" };

/**
 * Buyer self-service for returns and claims.
 *
 * The Backend is Spree 6.0.4's own Store API: this panel opens and reads the
 * native records and moves nothing. Approval, receipt and the refund belong to
 * the seller and staff, so a buyer cannot approve, receive or refund their own
 * request — and the UI offers no such control.
 *
 * Two things the Store API withholds are read from Empire's read-only seam:
 * the fulfillment-item id a request must name (the Store API publishes only a
 * line-item manifest), and the store's reason vocabulary. Both are reads; no
 * write is duplicated.
 */
export function PostSalePanel({ order }: { order: Order }) {
  const { locale, t, td } = useLocale();
  const [mode, setMode] = useState<Mode>("return");
  const [units, setUnits] = useState<PostSaleUnit[]>([]);
  const [returns, setReturns] = useState<PostSaleReturn[]>([]);
  const [claims, setClaims] = useState<PostSaleClaim[]>([]);
  const [reasons, setReasons] = useState<PostSaleReasons>({ returns: [], claims: [] });
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reasonId, setReasonId] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Mode | null>(null);

  const load = useCallback(async () => {
    const [unitResult, returnResult, claimResult, reasonResult] = await Promise.all([
      listPostSaleUnits(order.id),
      // A guest-only order read through a customer JWT answers 403/404 on the
      // post-sale records; that is a real "not available", not a page error.
      listReturns(order.id).catch((cause: unknown) => {
        if (cause instanceof SpreeApiError && (cause.status === 403 || cause.status === 404)) return { data: [] as PostSaleReturn[] };
        throw cause;
      }),
      listClaims(order.id).catch((cause: unknown) => {
        if (cause instanceof SpreeApiError && (cause.status === 403 || cause.status === 404)) return { data: [] as PostSaleClaim[] };
        throw cause;
      }),
      listPostSaleReasons().catch(() => ({ data: { returns: [], claims: [] } as PostSaleReasons })),
    ]);
    setUnits(unitResult.data);
    setReturns(returnResult.data);
    setClaims(claimResult.data);
    setReasons(reasonResult.data);
    setQuantities({});
    setReasonId("");
    setMemo("");
  }, [order.id]);

  useEffect(() => {
    let active = true;
    (async () => {
      try { await load(); }
      catch (cause) { if (active) setError(cause instanceof Error ? cause.message : String(cause)); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [load]);

  /** Statuses come from the API's own vocabulary; a status this version does
   * not know is shown as the raw token rather than guessed into a translation. */
  const statusLabel = (kind: Mode, status: string) =>
    td(`${kind === "return" ? "return_status" : "claim_status"}_${status}`, status);
  const statusTone = (kind: Mode, status: string) =>
    (kind === "return" ? RETURN_TONES[status] : CLAIM_TONES[status]) ?? "gray";

  const returnable = units.filter((unit) => unit.returnable_quantity > 0);
  const claimable = (order.items ?? []).filter((line) => (line.quantity ?? 0) > 0);
  // A second request on the same order is legitimate — Spree bounds each one
  // by the units the earlier requests left, and rejects a request that exceeds
  // them with its own error. Nothing here is pre-empted with a client rule that
  // could disagree with the workflow.
  const selected = Object.values(quantities).some((quantity) => quantity > 0);

  const setQuantity = (id: string, value: number, max: number) =>
    setQuantities((current) => ({ ...current, [id]: Math.max(0, Math.min(max, Number.isFinite(value) ? value : 0)) }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(null); setDone(null);
    try {
      if (mode === "return") {
        const items = returnable
          .map((unit) => ({ fulfillment_item_id: unit.id, quantity: quantities[unit.id] ?? 0 }))
          .filter((item) => item.quantity > 0);
        if (items.length === 0) return;
        await createReturn(order.id, items, { reason_id: reasonId || undefined, memo: memo.trim() || undefined });
        setDone("return");
      } else {
        const items = claimable
          .map((line) => ({ line_item_id: line.id, quantity: quantities[line.id] ?? 0, description: memo.trim() || undefined }))
          .filter((item) => item.quantity > 0);
        if (items.length === 0) return;
        await createClaim(order.id, items, { reason_id: reasonId || undefined, memo: memo.trim() || undefined });
        setDone("claim");
      }
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }

  if (loading) return <p role="status" className="text-sm text-gray-500">{t("loading")}</p>;

  return (
    <Card>
      <CardHeader title={t("post_sale_title")} subtitle={t("post_sale_subtitle")} />
      <CardBody className="space-y-6">
        <ErrorNotice message={error} />
        {done ? (
          <InlineNotice tone="jade">
            {done === "return" ? t("return_requested_note") : t("claim_opened_note")}
          </InlineNotice>
        ) : null}

        <div role="tablist" className="flex gap-1 border-b border-gray-200">
          {(["return", "claim"] as Mode[]).map((kind) => (
            <button
              key={kind}
              role="tab"
              type="button"
              aria-selected={mode === kind}
              onClick={() => { setMode(kind); setReasonId(""); setQuantities({}); setMemo(""); }}
              className={
                mode === kind
                  ? "-mb-px border-b-2 border-jade-700 px-3 py-2.5 text-sm font-semibold text-navy-950"
                  : "-mb-px border-b-2 border-transparent px-3 py-2.5 text-sm font-semibold text-gray-500 hover:text-navy-800"
              }
            >
              {kind === "return" ? t("returns_tab") : t("claims_tab")}
            </button>
          ))}
        </div>

        <History
          mode={mode}
          returns={returns}
          claims={claims}
          order={order}
          statusLabel={statusLabel}
          statusTone={statusTone}
        />

        {mode === "return" ? (
          returnable.length === 0 ? (
            <EmptyState icon="package" title={t("no_returnable_units")} message={t("no_returnable_units_body")} />
          ) : (
            <form onSubmit={submit} className="space-y-4" data-testid="return-form">
              <h3 className="text-sm font-bold text-navy-950">{t("open_return")}</h3>
              <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                {returnable.map((unit) => (
                  <UnitRow
                    key={unit.id}
                    id={unit.id}
                    name={unit.name ?? t("product")}
                    options={unit.options_text}
                    max={unit.returnable_quantity}
                    hint={`${t("returnable_quantity")}: ${formatCount(unit.returnable_quantity, locale)}`}
                    value={quantities[unit.id] ?? 0}
                    onChange={(value) => setQuantity(unit.id, value, unit.returnable_quantity)}
                    quantityLabel={t("order_quantity")}
                  />
                ))}
              </ul>
              {reasons.returns.length > 0 ? (
                <Select label={t("reason")} value={reasonId} onChange={(event) => setReasonId(event.target.value)}>
                  <option value="">{t("reason_not_specified")}</option>
                  {reasons.returns.map((reason) => <option key={reason.id} value={reason.id}>{reason.name}</option>)}
                </Select>
              ) : null}
              <TextArea label={t("memo")} value={memo} onChange={(event) => setMemo(event.target.value)} rows={2} maxLength={500} hint={t("memo_hint")} />
              <Button type="submit" busy={busy} disabled={busy || !selected}>{t("request_return")}</Button>
            </form>
          )
        ) : claimable.length === 0 ? (
          <EmptyState icon="package" title={t("no_claimable_items")} />
        ) : (
          <form onSubmit={submit} className="space-y-4" data-testid="claim-form">
            <h3 className="text-sm font-bold text-navy-950">{t("open_claim")}</h3>
            <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
              {claimable.map((line) => (
                <UnitRow
                  key={line.id}
                  id={line.id}
                  name={line.name}
                  options={line.options_text}
                  max={line.quantity ?? 0}
                  hint={`${t("order_quantity")}: ${formatCount(line.quantity, locale)}`}
                  value={quantities[line.id] ?? 0}
                  onChange={(value) => setQuantity(line.id, value, line.quantity ?? 0)}
                  quantityLabel={t("order_quantity")}
                />
              ))}
            </ul>
            {reasons.claims.length > 0 ? (
              <Select label={t("reason")} value={reasonId} onChange={(event) => setReasonId(event.target.value)}>
                <option value="">{t("reason_not_specified")}</option>
                {reasons.claims.map((reason) => <option key={reason.id} value={reason.id}>{reason.name}</option>)}
              </Select>
            ) : null}
            <TextArea label={t("what_went_wrong")} value={memo} onChange={(event) => setMemo(event.target.value)} rows={3} maxLength={1000} hint={t("what_went_wrong_hint")} />
            <Button type="submit" variant="danger" busy={busy} disabled={busy || !selected}>{t("open_claim")}</Button>
          </form>
        )}

        <p className="text-xs leading-5 text-gray-500">{t("post_sale_help")}</p>
        <dl className="rounded-xl bg-navy-50 p-4">
          <DataRow label={t("order_number")} value={order.number} dir="ltr" />
          <DataRow label={t("post_sale_approval_note")} value={t("post_sale_staff_decides")} />
        </dl>
      </CardBody>
    </Card>
  );
}

function UnitRow({ id, name, options, max, hint, value, onChange, quantityLabel }: {
  id: string; name: string; options?: string | null; max: number; hint: string;
  value: number; onChange: (next: number) => void; quantityLabel: string;
}) {
  const inputId = `post-sale-quantity-${id}`;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-navy-900">{name}</p>
        {options ? <p className="text-2xs text-gray-500">{options}</p> : null}
        <p className="text-2xs text-gray-500">{hint}</p>
      </div>
      <label htmlFor={inputId} className="flex items-center gap-2 text-sm">
        <span className="text-gray-600">{quantityLabel}</span>
        <input
          id={inputId}
          type="number"
          dir="ltr"
          min={0}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-9 w-20 rounded-lg border border-gray-300 px-2 text-sm"
        />
      </label>
    </li>
  );
}

/** What was already asked for. Amounts are only shown once the Backend has
 * decided one — a request is not a refund. */
function History({ mode, returns, claims, order, statusLabel, statusTone }: {
  mode: Mode;
  returns: PostSaleReturn[];
  claims: PostSaleClaim[];
  order: Order;
  statusLabel: (kind: Mode, status: string) => string;
  statusTone: (kind: Mode, status: string) => BadgeTone;
}) {
  const { t, locale } = useLocale();
  const rows = mode === "return" ? returns : claims;
  const empty = mode === "return" ? t("no_returns") : t("no_claims");
  return (
    <section>
      <h3 className="mb-2 text-sm font-bold text-navy-950">{t("post_sale_history")}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {rows.map((record) => (
            <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-sm">
              <span className="font-semibold text-navy-900" dir="ltr">{record.number}</span>
              <Badge tone={statusTone(mode, record.status)}>{statusLabel(mode, record.status)}</Badge>
              {record.refund_total ? <Price amount={record.refund_total} currency={order.currency} locale={locale} size="sm" /> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
