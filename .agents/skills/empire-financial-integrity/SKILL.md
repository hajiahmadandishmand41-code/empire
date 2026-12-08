---
name: empire-financial-integrity
description: "Use for payments, refunds, order totals, taxes, fees, discounts, AFN pricing, commissions, seller balances, payouts, transfers, reconciliation or any change affecting money or accounting records."
---

# Empire Financial Integrity

## Principle
Money changes require correctness, traceability, idempotency and reconciliation. A visually correct amount is not proof of a financially correct transaction.

## Rules
- Backend calculations and persisted financial records are authoritative; never trust browser-calculated totals.
- Follow Spree 6 money and order models. Use decimal-safe values and currency-aware operations; never binary floating point for monetary arithmetic.
- Preserve currency on every amount. Never combine currencies without an explicit conversion rule and recorded rate/source.
- Respect configured currencies including AFN. Do not guess precision or hard-code rounding; inspect configuration and tests.
- Never recompute a placed order using today's prices, tax rules, discounts or commissions. Preserve immutable financial snapshots.
- Distinguish cart totals from placed-order totals, included/additional tax, fees, discounts, delivery, gift cards, store credits and amounts due.
- Commission rate, commission rule, commission line, seller transfer and payout are distinct records. Do not replace an auditable ledger with a mutable balance field.
- Preserve immutable transfer/commission history. Correct errors through explicit reversal/adjustment records and audit trails, not silent edits/deletes.
- Refunds and payout changes must be idempotent and traceable to the source payment/order/transfer.
- Prevent double capture, refund or payout and replayed webhook side effects with supported idempotency keys, transactions, uniqueness and provider event identifiers.
- Verify webhook signatures before processing; handlers must be idempotent.
- Never log payment credentials, full card data, secrets, gateway tokens or private seller finance details.
- Do not add PAN/CVC storage; use gateway tokenization/provider flows.
- Restrict finance actions to least-privilege roles and server-side scopes.

## Before modifying finance code
Inspect current Spree model/workflow/provider contracts, schema and decimal precision, currency configuration, existing ledger path, authorization and seller scope, idempotency/concurrency controls, reconciliation and audit behavior.

## Required tests
Cover decimal rounding, configured currencies/AFN, tax-inclusive and additional-tax cases, discounts/fees/commission, retry/concurrency, provider failure/rollback, refund/reversal duplicates, seller-to-seller financial isolation, and immutability of placed-order money after catalog price changes.

## Stop and escalate
Obtain a policy decision before changing commission policy, seller entitlement, payout timing, customer charge, refund eligibility, accounting meaning, currency conversion or audit retention. Never invent accounting policy or silently alter customer prices.
