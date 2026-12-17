# Empire Feature Matrix

Classification used throughout `docs/`:

1. **Spree-native** — capability provided by Spree 6.0.4 and used as-is (no Empire fork).
2. **Empire-custom** — implemented in the host app on top of Spree.
3. **Planned / blocked** — not complete; needs external service, legal review, or further work.

"Implemented" means the code exists in this repository. Execution evidence (which CI jobs actually ran and passed) is recorded separately in `docs/TESTING.md` and the audit report; a feature is only *verified* when the referenced job is green.

## 1. Spree-native (used as-is)

| Category | Feature | Notes |
|----------|---------|-------|
| Catalog | Products, variants, options, taxonomies/taxons, properties, media | Spree core |
| Pricing | Base prices, price lists, volume/quantity tiers | Spree core (`min_quantity`, `price_list_id`) |
| Inventory | Stock locations, stock levels, transfers | Spree core |
| Orders / cart | Carts, items, discount codes, fulfillments, payments, complete; multi-vendor order groups | Store API v3 |
| Marketplace | Sellers, approval, commission rates, order splitting, seller transfers, payouts | Spree core marketplace |
| B2B | Companies, memberships, catalogs, assignments, quantity rules (MOQ/order multiple), PO numbers | Spree core |
| Payments | Payment-method framework, manual capture, Check/offline base | Spree core |
| Shipping | Shipping methods, zones, delivery rates, fulfillments | Spree core |
| Customers | Registration, JWT auth, addresses, account | Store API v3 |
| APIs | Store / Admin / Seller API v3 | Vendored specs in `docs/api/spree-6.0.4/` |
| Dashboards | Admin + Seller React starters | `apps/dashboard`, `apps/seller-dashboard` |
| Jobs / cache / cable | Solid Queue / Cache / Cable (PostgreSQL) | No Redis required |

## 2. Empire-custom (implemented in host app)

| Category | Feature | Location |
|----------|---------|----------|
| Localization | Dari (`fa-AF` UI, `fa` content) + English; Pashto **draft only** | `server/config/locales/`, `storefront/src/lib/i18n.ts` |
| Localization | RTL/LTR layout, AFN formatting, localized number entry and Kabul-time display (Persian calendar for Dari in `formatDate`) | `storefront/src/app/`, `storefront/src/lib/currency.ts` |
| Afghanistan geo | 34 provinces + districts (Dari/English); the storefront reads all 34 in one `limit=100` call so the endpoint's 25-row default cannot drop the last nine | `empire_provinces`, `empire_districts`, `server/db/seeds/empire_seed.rb`, `storefront/src/lib/api.ts` (`listProvinces`) |
| Marketplace | Seller application → pending native seller; staff approves via native Admin API. Every field the form collects is persisted: shop name, legal name, registration number and description onto the seller's columns, and owner name, phone, address, city and categories onto its `metadata` | `POST /api/v3/store/empire/seller_applications` |
| Marketplace | Payout **two signatures**: at or above `EMPIRE_DUAL_APPROVAL_THRESHOLD` (default `0` = off) the first administrator's approval is recorded on the request (`first_approved_by`, `first_approved_at`, `first_approved_amount`) and nothing is sent until a second, different administrator confirms the same figure; the same reviewer is refused. The request shows as `awaiting_second_approval` to both sides, and a seller cannot open a second request while one waits | `Empire::ReviewPayoutRequest`, `empire_payout_requests` |
| Marketplace | Payout **request threshold**: a seller cannot open a review request while the payable balance is under their minimum payout (`minimum_payout_amount`, or the store default) — the same floor the native sweep applies — and the refusal quotes it. Then the payout **review** gate before the native payout sweep, with the reviewer naming the figure: `expected_amount` is what the sweep would claim now, a blank or stale `amount` is a 422, and the settled `payout_amount` is read back afterwards | `empire_payout_requests`, `Empire::ReviewPayoutRequest`, `Empire::PayoutRequestSerializer` |
| Post-sale | Buyer self-service **returns and claims** on the native 6.0.4 workflows (open → review → refund/replacement) | `GET /api/v3/store/empire/orders/{id}/fulfillment_items` (the `fi_` id + returnable qty the Store API withholds), `GET /api/v3/store/empire/post_sale_reasons`; writes go to native `POST /store/orders/{id}/{returns,claims}`; UI in `storefront/src/components/account/post-sale-panel.tsx` |
| B2B | RFQ + seller inbox + seller quotes + buyer accept | `empire_rfqs`, `empire_quotes`, `Empire::AcceptQuote`; `GET /api/v3/seller/empire/rfqs` is the seller's inbox (requests addressed to them, or open to all approved sellers); Empire list endpoints use Store API v3 pagination metadata |
| Payments | Cash on Delivery (manual capture, never auto-paid) | `Empire::CashOnDelivery < Spree::PaymentMethod::Check` |
| Staff UI | Admin payout review (with the amount to confirm), admin RFQ oversight, seller quotation inbox, seller payout requests, staff login | `storefront/src/app/admin/{payout-requests,rfqs}`, `storefront/src/app/seller/{payout-requests,rfqs}`, `components/staff-login.tsx` |
| Storefront | Shared jade and ink design system, self-hosted Dari/Latin fonts, responsive header, bottom navigation, category and province menus, optional public support contacts | `storefront/src/app/globals.css`, `src/components/{layout,ui,footer.tsx}`, `src/lib/{destination,site}.ts` |
| Storefront | Manual photographic campaigns, category shortcuts, product rails, seller storefronts and paginated collections (including offers/wholesale) in merchant-defined order over published Store records | `storefront/src/components/home/`, `src/app/{offers,wholesale,collections,vendors}` |
| Storefront | Keyboard typeahead, URL-backed search, scoped facets, stock, repeated options, price ranges, sorting and pagination | `storefront/src/components/{layout/search-field,catalog/filter-panel,ui/pagination}.tsx`, `/products` |
| Storefront | Product gallery, variant picker, pack and minimum-order hints, quick add, related items, RFQ handoff through sign-in/registration | `/products/[slug]`, `/rfq`, `src/lib/order-quantity.ts`, `src/components/{product,account/auth-form.tsx}` |
| Storefront | Favourites on cards, product detail, `/wishlist` and account. Browser-only snapshots of price and chosen variant. Unresolved options link to the chooser; remove on successful move to cart | `storefront/src/components/{wishlist-context,wishlist-panel}.tsx` |
| Storefront | Shared basket, discount code entry/removal, company and PO selection, shipping/billing, rates for each fulfillment, non-session payment selection and order confirmation. The Store owns totals and order state | `/cart`, `/checkout`, `storefront/src/components/{cart-context,address-fields,checkout/summary}.tsx` |
| Development | Keyless `next dev` preview: bilingual sample data, browser-local basket, read-only checkout. Not production inventory or a substitute for Backend testing | `storefront/src/lib/{store-mode.ts,preview/}`, `storefront/tests/preview/` |
| Storefront | Password reset: request form that confirms identically for unknown addresses, and a token page that sets a new password through the Store API | `/forgot-password`, `/reset-password/[token]` |
| Security | CSP plus `nosniff`, `Referrer-Policy`, `COOP`, `Permissions-Policy` and HSTS on every storefront response; framing restricted by `frame-ancestors` (`STOREFRONT_FRAME_ANCESTORS` overrides) | `storefront/next.config.ts` |
| Security | Fixed-window rate limits on login (10/3 min), refresh (60/3 min), registration (5/10 min) and password resets (5 + 10/10 min), keyed on the resolved client IP in `Rails.cache` so every worker shares the count | `server/lib/empire/rate_limit.rb`, `server/config/application.rb` |
| Tooling | Static audit gate plus CI RuboCop, security scans and non-gating Cobertura coverage artifact | `scripts/audit-static.mjs`, `.github/workflows/backend-ci.yml` |
| Tests | RSpec (models/services/security, including the credential rate limiter), Playwright (storefront + live marketplace/B2B journey), dashboard contract tests | `server/spec/`, `storefront/e2e/`, `apps/*/src/contract.test.ts` |

## 3. Planned / blocked (not complete)

| Feature | Blocker / needed |
|---------|------------------|
| Pashto (`ps-AF`) full translation | Draft stub only; not offered in the UI |
| Stripe / Stripe Connect live payments | Legal review for target market + live credentials; gem present, not enabled |
| Bank transfer with receipt upload/verification | **Not implemented** (earlier docs were inaccurate) |
| Local PSP adapter | No provider contract/credentials |
| Carrier API (DHL/FedEx/Afghan Post) | No carrier contract; manual Spree rates only |
| ~~Disputes / claims workflow~~ | **Resolved 2026-12-08 by using Spree natively**: 6.0.4 ships `spree_claims` (open → approved → resolved/denied/canceled, resolutions refund/replacement/refund_and_replacement) with Store API endpoints for the buyer and Admin/Seller dashboards for staff. Empire added only the read-only seam the Store API omits (see below); **no `empire_disputes` table is needed and none was added**. |
| Solar Hijri date entry | Display support in `formatDate` only; date input not implemented |
| District admin correction UI | Planned |
| Meilisearch / S3 / SMTP production | Optional env wiring exists; services not provisioned |
| Production deployment | Not performed |
