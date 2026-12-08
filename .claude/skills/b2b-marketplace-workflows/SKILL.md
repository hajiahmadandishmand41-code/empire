---
name: b2b-marketplace-workflows
description: Use for B2B companies, memberships, catalogs, price lists, MOQ, volume pricing, RFQ, seller quotes, purchase orders, multi-vendor orders, or seller onboarding.
---

# B2B and marketplace workflow skill

## Source of truth
Read `docs/ARCHITECTURE.md`, relevant feature docs, API specs and current implementation before designing. Empire uses Spree 6.0.4; many B2B/marketplace capabilities (sellers, commissions, order splitting, companies, catalogs, price lists, volume tiers, MOQ and PO numbers) are native Spree features. Confirm the exact API and behavior in the installed 6.0.4 contracts.

## Workflow rules
- Seller application is pending until authorized staff approval. Public signup must not self-approve or grant seller privileges.
- Prefer native Spree companies, memberships, catalogs, price lists, volume pricing, MOQ and PO capabilities. Do not duplicate native data models without a documented gap.
- Scope company buyer access by membership and company role.
- Scope seller data and actions to the authenticated seller.
- RFQ → seller quote → buyer accept/reject/expiry must have explicit states, actor authorization, timestamps and auditability.
- Quote acceptance must validate ownership, status, expiry, currency, pricing and remaining validity on the server.
- Conversion from accepted quote to cart/order must be atomic and idempotent; prevent double acceptance/order creation.
- Multi-seller cart/order splitting and commission allocation must use native Spree behavior where available; do not manually double-count totals or transfers.

## Tests
Cover seller pending/approved/rejected/suspended access; company membership roles; cross-company and cross-seller access denial; quote expiry/replay; price/MOQ validation; concurrent acceptance; and conversion rollback. Update feature docs and mark the capability as Spree-native, Empire-custom or planned/blocked.
