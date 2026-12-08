---
name: empire-seller-isolation
description: "Use whenever a change touches sellers, seller users, catalog ownership, orders, stock, RFQ, quotes, commissions, payouts, Seller API or cross-seller data access. Requires backend-enforced ownership, tenant isolation and negative authorization tests."
---

# Empire Seller Isolation and Authorization

## Security objective
A seller may access only records and actions explicitly authorized for that seller. Seller A must never read, mutate, delete, export, infer or trigger side effects against Seller B's records.

## Mandatory rules
- Enforce authorization in the Backend, not just by hiding UI controls.
- Never trust seller ID, store ID, owner ID, role, status, commission, payout destination or privilege supplied by a client.
- Resolve the authenticated seller from verified request context and scope every query through that seller.
- Resolve every foreign key in a write body within the authenticated seller and current store.
- Use the Spree 6 Seller API and seller authorization model; never substitute Admin API credentials in seller-facing code.
- Keep Admin, Seller and Customer identities/sessions distinct.
- Seller onboarding is approval-gated. An application is not an active seller. Never implement self-approval or bypass the approval workflow.
- Use Spree workflows for seller status transitions; do not directly assign status fields to force approval.
- Protect seller documents and private uploads; do not expose them through public URLs.
- Avoid disclosing whether another seller's record exists; follow existing not-found/forbidden API conventions.
- Audit administrative approval, rejection, suspension and privilege changes.

## Required negative tests
For each seller-scoped resource, test:
1. Seller A can access an authorized own record.
2. Seller A cannot read Seller B's record.
3. Seller A cannot update or delete Seller B's record.
4. Seller A cannot forge ownership in submitted attributes.
5. Unauthenticated users cannot access seller-only actions.
6. Pending/unapproved sellers cannot use active-seller capabilities.
7. Seller tokens cannot reach admin-only operations.
8. Filters, nested associations, exports and background jobs preserve seller scope.

Use real authenticated requests or established request-spec helpers. Unit tests alone do not prove endpoint isolation.

## Spree guidance
Use `spree-auth-permissions`, `spree-api-v3`, `spree-marketplace` and `spree-security` for Spree contracts, but inspect current code. A client-provided `X-Spree-Seller-Id` or raw ID is not proof of ownership.

## Stop conditions
Escalate if server-side ownership cannot be proven, a controller performs unscoped lookup, a job lacks explicit seller/store context, access control exists only in UI, negative isolation tests are missing, or proposed behavior conflicts with approval policy. Never weaken authorization tests to make a feature pass.
