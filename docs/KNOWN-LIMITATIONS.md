# Known Limitations

Honest status of what is **not implemented, not executed, or not operational**. Required reading before any production consideration. Execution evidence is in `docs/TESTING.md` and the audit report.

## Agent sandbox limitations

- **No Ruby / Rails / Bundler**, **no PostgreSQL**, **no Docker** locally. Backend specs, migrations, seeds and `docker compose` cannot run in this sandbox; they are executed (or not) by GitHub Actions.
- Node.js/npm are available, so frontend lint/typecheck/build and dashboard builds/tests run locally.
- A feature is only counted as verified when a CI job proves it; local absence is reported as NOT RUN / BLOCKED, never as PASS.

## Not implemented (code absent)

- **Bank transfer with receipt upload/verification** — no model, endpoint, or admin workflow.
- **Disputes / claims** — no `empire_disputes` table or workflow.
- **Pashto (`ps-AF`)** — draft stub only; not offered in the UI.
- **Strict +93 phone validation across all flows** — checkout normalizes digits but does not validate national numbering. Seller applications and account settings have client-side checks.
- **Solar Hijri date input** and **district admin correction UI** — planned. Some storefront displays use the Persian calendar via `Intl`.
- **Carrier API / real-time shipping quotes** — manual Spree rates only.
- **Local PSP / Stripe live payments** — gem present, not enabled; needs legal review + credentials.

## Implemented but not production-proven

- COD, RFQ/quotes (with the seller inbox), payout review (with the amount confirmation), seller application, geography seed: implemented and covered by specs/E2E in CI, but not exercised against real delivery, real banks, or real sellers. New pagination request specs cover collection metadata, boundaries, seller isolation and query counts; consider them unverified until the current PR's backend CI passes.
- RFQ/quote records created before the API currency fix may have been assigned the database default AFN instead of the intended currency. Do not automatically relabel existing amounts: identify and reconcile affected agreements using original commercial evidence. The currency regression specs must pass backend CI before this fix is considered verified.
- Marketplace/B2B rely on native Spree behaviour; operators must configure commission rates, shipping zones/rates, catalogs and price lists for their business.

## Frontend / dashboards

- Storefront: lint, typecheck and production build run locally and in CI; Playwright E2E runs in CI against the Docker stack.
- Keyless `next dev` is a sample catalogue, **not** an operational shop. The checkout is read-only. Sign-in, registration, password reset, newsletter, discount submission, staff operations, seller applications and RFQ writes require a connected store. Production never substitutes fixtures on an outage. Configure real inventory, media, collections and contacts separately.
- Favourites are browser-local snapshots, not account-synced wishlists. A destination preference is not a shipping quote. Persistence may be unavailable when storage is blocked. Quantity and pack controls are hints; the Store revalidates stock, buyer-specific terms, discounts and totals.
- Checkout supports payment methods that do not require a payment session. Remembering the submitted payment while retrying completion on the same screen is not payment-provider idempotency across reloads. The live Docker journey is still required.
- `apps/dashboard` and `apps/seller-dashboard`: Spree starters with contract tests; built/typechecked/linted in CI. They are not deeply customized for Empire beyond base path and contract checks.

## Security posture

- **CSP is header-based, not nonce-based.** `script-src` still admits `'unsafe-inline'`
  because Next inlines its bootstrap scripts and the JSON-LD blocks are raw
  `<script>` elements; what the policy does enforce is that no script, frame or
  form target can come from another origin. Moving to a nonce policy means
  threading the middleware nonce through every inline script, so it is a
  follow-up rather than a half-done change.
- **Refresh tokens are held in client storage**, not in an HttpOnly cookie. The
  storefront's API client and its Playwright journey both depend on that
  behaviour, so a cookie migration has to move the client, the tests and the
  logout path together.
- **Rate limiting is per client IP and per instance of the shared cache.** A
  distributed attack from many addresses is not covered, and a null cache (test
  environment) disables the counter by design.

## Deployment / operations

- No production deployment performed; no real gateway/carrier/SMTP/object storage connected.
- The production Render Blueprint does **not** run `db:migrate` or `db:seed` during service deployment. Production migrations use the manually dispatched, protected `.github/workflows/production-migrate.yml` workflow. The one-time initial seed is opt-in, defaults to off, and refuses to run if a Spree store already exists. Render auto-deploy is disabled. Keep migrations separate from service deploys and never run the initial seed as a routine deployment step.
- Backup automation documented only.
- No penetration test; Brakeman/bundle-audit and RuboCop run in CI (status in TESTING/report). Coverage is collected as a non-gating Cobertura artifact.
- Backend quality checks and specs remain unverified locally because Ruby, Bundler, PostgreSQL and Docker are absent; consult CI for pass/fail evidence.
