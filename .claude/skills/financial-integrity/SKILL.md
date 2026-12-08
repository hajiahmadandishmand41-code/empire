---
name: financial-integrity
description: Use for prices, currencies, carts, orders, commissions, payment methods, COD, refunds, seller payouts, ledger, settlement, or any monetary calculation.
---

# Empire financial integrity skill

Money correctness is a release blocker.

## Rules
- Inspect Spree 6.0.4 money, pricing, tax, discount, payment and seller transfer APIs before coding. Do not invent financial fields or duplicate native accounting.
- Never use binary floating point for monetary arithmetic. Use the project's decimal/money representation and explicit currency.
- Never trust a client-supplied price, discount, commission, tax, currency, seller total or payout amount. Recalculate/validate on the server.
- Define rounding, precision, currency conversion and allocation rules explicitly. Preserve AFN currency semantics; do not assume every transaction is AFN if the platform supports multiple currencies.
- Use database transactions and idempotency for checkout completion, payment callbacks, quote acceptance, refunds and payout operations.
- Prevent duplicate capture, refund, commission, transfer and settlement on retries or concurrent requests.
- Preserve an auditable trail for who approved/rejected/changed payment and payout state, when, and why.
- Do not mark COD orders as paid automatically; documented behavior is manual capture.
- Do not claim local bank transfer receipts or local PSP integration are implemented unless code and tests prove it. README currently describes bank transfer/local PSP as not implemented.
- Distinguish payment authorization, capture, refund, seller earnings, payout review and payout completion. Never collapse them into one boolean.

## Tests
Test rounding boundaries, zero/negative/large amounts, currency mismatch, duplicate webhook/request, concurrent state changes, partial failure/rollback, commission split reconciliation and seller payout authorization. Verify totals reconcile across cart, order, payment, commission and seller transfer. Escalate unclear accounting rules rather than inventing them.
