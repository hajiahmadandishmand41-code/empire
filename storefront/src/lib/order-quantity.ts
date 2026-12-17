import type { Variant } from "./api";

/** Storefront hints only. The server validates the buyer's actual terms.
 * The first orderable amount must satisfy both the minimum and the pack size. */
export function orderQuantity(variant?: Pick<Variant, "minimum_order_quantity" | "order_multiple">) {
  const minimum = Math.max(1, variant?.minimum_order_quantity ?? 1);
  const step = Math.max(1, variant?.order_multiple ?? 1);
  const first = Math.ceil(minimum / step) * step;
  return { first, step };
}

export function normalizeQuantity(input: number, variant?: Variant) {
  const { first, step } = orderQuantity(variant);
  if (!Number.isSafeInteger(input)) return first;
  return Math.min(Math.floor(999_999_999 / step) * step, Math.max(first, Math.round(input / step) * step));
}
