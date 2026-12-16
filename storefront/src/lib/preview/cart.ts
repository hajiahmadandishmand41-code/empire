/** Local visual rehearsal only. This key never contains a live cart reference,
 * token, address or payment information. There is intentionally no order API. */
import type { Cart, LineItem } from "../api";
import { normalizeQuantity } from "../order-quantity";
import { type Locale } from "../i18n";
import { previewCatalog } from "./catalog";

const key = "empire.preview.lines.v1";
// Sandboxed/third-party frames may disallow persistent storage. Keep the
// preview functional for the lifetime of this page in that case only.
let transientLines: string | null = null;
export type PreviewChange = { variant: string; add: number } | { variant: string; set: number };

export function previewCart(locale: Locale, change?: PreviewChange): Cart {
  const lines = new Map<string, number>();
  try {
    const saved = JSON.parse(transientLines ?? localStorage.getItem(key) ?? "[]");
    for (const [id, count] of saved) {
      if (typeof id === "string" && Number.isSafeInteger(count) && count > 0) lines.set(id, count);
    }
  } catch { /* Missing or malformed preview data is not a live cart error. */ }
  const products = previewCatalog(locale).products;
  if (change) {
    const id = change.variant;
    const variant = products.flatMap((item) => item.variants ?? []).find((entry) => entry.id === id);
    const quantity = "add" in change ? (lines.get(id) ?? 0) + change.add : change.set;
    if (!variant || !Number.isSafeInteger(quantity) || (quantity !== 0 && quantity !== normalizeQuantity(quantity, variant))) {
      throw new Error("action_error");
    }
    if (quantity) lines.set(id, quantity);
    else lines.delete(id);
    const encoded = JSON.stringify([...lines]);
    try { localStorage.setItem(key, encoded); transientLines = null; }
    catch { transientLines = encoded; }
  }

  const items: LineItem[] = [];
  let sum = BigInt(0);
  for (const [id, quantity] of lines) {
    const item = products.find((product) => product.variants?.some((variant) => variant.id === id));
    const variant = item?.variants?.find((entry) => entry.id === id);
    if (!item || !variant?.price?.amount) continue;
    const total = BigInt(variant.price.amount) * BigInt(quantity);
    sum += total;
    items.push({
      id, variant_id: id, quantity, name: item.name, slug: item.slug, options_text: variant.options_text,
      thumbnail_url: item.thumbnail_url, currency: "AFN", price: variant.price.amount, total: String(total),
    });
  }
  return {
    id: "preview", token: "", items, item_total: String(sum), total: String(sum), currency: "AFN", locale,
    delivery_total: null, tax_total: "0", shipping_address: null, billing_address: null, email: null,
    requirements: [], fulfillments: [], payment_methods: [], company_id: null, po_number_required: false, po_number: null,
  };
}
