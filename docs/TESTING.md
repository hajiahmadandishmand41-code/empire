# Testing

Empire requires real automated tests. A test is only reported as passing when it actually executed (locally or in GitHub Actions). The latest PASS/FAIL/NOT RUN/BLOCKED evidence is recorded in `docs/AUDIT-REPORT.md` and the PR comment.

## Static audit (local, no Ruby/Docker needed)

```bash
node scripts/audit-static.mjs          # gate
node scripts/audit-static.mjs --write  # regenerate server en/fa-AF YAML from storefront JSON
```

Checks: storefront locale key and placeholder parity, Dari script / no stray Latin, Pashto draft marker, backend `empire.*` key coverage, YAML parse + unique keys (locales and all workflows), compose build source (`server/Dockerfile`), API contract vs vendored Spree specs, exact `= 6.0.4` pins in both `Gemfile` and `Gemfile.lock`, Render Blueprint checks (Frankfurt, manual deploy, external Neon, no migrator secret in runtime), and protected production-migration workflow checks.

## Backend (RSpec) — CI / Docker only

Sandbox has no Ruby/PostgreSQL/Docker, so backend specs are **NOT RUN locally**. They run in `.github/workflows/backend-ci.yml` on Ubuntu with PostgreSQL 18 and Ruby 4.0.10:

1. `bundle install` (frozen; Gemfile and lock must agree on `= 6.0.4`)
2. `bin/rails db:create db:migrate` + migration status
3. `bin/rails db:seed` twice (idempotence)
4. Runtime boot / Empire extension proof (`scripts/verify-runtime.mjs`)
5. `bundle exec rspec` with CI-only SimpleCov instrumentation; Cobertura XML is uploaded as a non-gating `backend-coverage` artifact
6. `rubocop app spec` (offenses fail)
7. `brakeman` (warnings fail) and `bundle-audit` (advisories fail)

Spec areas: `spec/models/empire/*` (COD, seeds), `spec/services/empire/*` (accept quote, review payout), `spec/requests/empire/security_spec.rb` (auth, seller isolation, company scoping, payout review), `spec/requests/empire/post_sale_spec.rb` (fulfillment-item and reason reads, order scoping, and the proof that Empire adds no post-sale write route), `spec/requests/empire/api_quality_spec.rb` (all six collection endpoints, pagination defaults/limits/malformed and out-of-range inputs, empty collections, seller isolation, preserved payload fields, and SELECT-count guards for eager loading), `spec/models/spree/image_processing_exposure_spec.rb` (the image-processing exposure analysis described in `docs/SECURITY.md`: the `#apply` dispatch, Spree's config-only transformations, the resolved vips processor, and the media write schema asserted **separately for `create` and `update`** through `Admin::MediaController.request_params_schema`), `spec/requests/active_storage_representations_spec.rb` (all **three** representation routes — `/representations/redirect/...`, `/representations/proxy/...` and the unprefixed `/representations/...` that Rails also routes to the redirect controller — each with a signed key that renders, and a forged key, an unsigned key and a tampered-signature key that must all `404`, plus a forged blob id; the route count is derived from `Rails.application.routes`, not hardcoded), `spec/requests/empire/media_strong_parameters_spec.rb` (a real `PATCH /api/v3/admin/products/:id/media/:id` through the actual `params.permit` path: a permitted attribute persists while `resize_to_limit`/`saver`/`resize_to_fill` leave no trace), plus Spree's agent-tools contract spec. The whole suite is green at the branch head (`ac152ea`): **67 examples, 0 failures**, including the 13 examples from the new post-sale spec. The three-route and media strong-parameters coverage described here is newer than that run and is reported only once a run for its own commit has finished.

### Ruby 4.0.10 security patch, post-sale stage, and image-processing audit — evidence (@ `ac152ea`)

Every row below comes from the runs for commit **`ac152ea`** — the last commit on the
branch that changes anything other than documentation, merged with current `main`
(`7d1ca53`) — so the table describes one tree rather than a mixture of runs. Commits
after it touch only this file and `docs/AUDIT-2026-11-16.md`; the full suite was
re-run green on them too. Permalinks:

| Check | Status | Evidence |
|---|---|---|
| Ruby interpreter is 4.0.10 in the backend job | **PASS** | [Backend CI run 48010799714](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/48010799714), step *Enforce the patched Ruby runtime* — fails the job unless `RUBY_VERSION` equals `server/.ruby-version` **and** is `>= 4.0.10` |
| Frozen install / `bundle check` | **PASS** | same run, step *Locked dependency check* |
| RuboCop | **PASS** | same run |
| migrations, migration status, schema drift | **PASS** | same run |
| seed + idempotence | **PASS** | same run |
| runtime boot proof (Spree 6.0.4) | **PASS** | same run — emits `spree_pinned` |
| RSpec, whole suite | **PASS** | same run, annotation `RSpec tally` — **67 examples, 0 failures**, including the image-processing exposure spec, the representation-URL request spec and the 13 post-sale examples |
| Brakeman — no Ruby2Shell / CVE-2026-132825 | **PASS** | same run (Brakeman 8.1.1, the release that adds the check). Scope: Brakeman reads the `.ruby-version` **file**, not the running interpreter — see `docs/SECURITY.md` |
| audit-exception gate | **PASS** | same run, step *Verify the audit exceptions are justified and unexpired* — `scripts/audit-exceptions.mjs` fails on a missing justification, a missing owner, an expired `review_by`, an id justified but absent from `ignore:`, or an id in `ignore:` with no reviewed entry |
| bundle-audit | **PASS (documented, expiring exception)** | same run, step *Bundle Audit* — `--config ../.bundler-audit.yml`. The only suppressed findings are `image_processing` 1.14.0 GHSA-jm85-wxjw-3vv5 and GHSA-v99p-m5vm-fqqc (both Critical, unfixable while `spree_core` pins `image_processing '~> 1.2'`). Any other advisory still fails the job. Accepted 2026-12-08, **review by 2027-03-08** — see `docs/SECURITY.md` |
| storefront lint / typecheck / build, dashboards | **PASS** | [Frontend CI run 48010799663](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/48010799663) |
| Docker dev stack + Playwright E2E | **PASS** | [E2E CI run 48010800242](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/48010800242) |
| dev image runs Ruby >= 4.0.10 | **PASS** | same run, job `browser` |
| production image build + smoke (Ruby >= 4.0.10, Spree 6.0.4, COD, 34 provinces, no demo leak) | **PASS** | same run, job `production-image` |

What is **not** covered by any of those runs: no external penetration test, no manual review of the media pipeline, and no run of the suite against a second database or object-storage backend. Those are limits of the evidence above, not additional passes.

Because job logs and artifacts are not downloadable from the agent sandbox, the version claims are proven *inside* CI instead of by reading a log: a backend step fails unless `RUBY_VERSION` equals `server/.ruby-version` and is `>= 4.0.10`, and both Docker jobs assert the same from inside the running containers.

Empire collection endpoints use the Store API v3 pagination envelope (`data` plus `meta` fields `page`, `limit`, `count`, `pages`, `from`, `to`, `in`, `previous`, and `next`). Default `limit` is 25 and the maximum is 100; this contract is listed in `docs/api/api-contract.json` and checked by the static audit. The lockfile also pins `websocket-driver` 0.9.2 and `websocket-extensions` 0.3.0 to address GHSA-pf93-24xc-xgxc. Other pinned versions this document refers to: `brakeman` 8.1.1, `rack` 3.2.9, Ruby 4.0.10.

Run locally through the supported Spree CLI: `npx spree rspec` (or `npx spree rspec spec/requests/empire/api_quality_spec.rb` for the pagination contract specs).

## Frontend (storefront)

```bash
cd storefront
npm ci
npm run lint        # eslint
npx tsc --noEmit    # typecheck
npm run build       # next build (standalone)
npm test            # lint + tsc
```

These run locally and in `frontend-ci.yml` (`storefront` job).

### Keyless browser checks (no Rails)

From `storefront/`, with port 3001 available or a **keyless** `next dev` already on that port:

```bash
npx playwright install chromium
npm run test:preview
```

`playwright.preview.config.ts` starts a dev server if needed. Set `PREVIEW_BASE_URL` to target an existing preview instead. The suite checks for the preview label, fails on browser errors and blocks `/api/**`. It does **not** replace or share global setup with the Docker-backed tests. Never point it at a configured store.

`tests/preview/storefront.spec.ts` covers campaigns, product rails, merchant collection order, localized page numbers, the 34-province picker, language persistence, keyboard search, gallery and tabs, no results, filter URLs, repeated options, Persian/Arabic digits, a saved variant and an unresolved choice, cart edits, pack sizes, RFQ links, disabled checkout, storage separation and the staff/buyer sign-in guards. Mobile scenarios exercise the menu, focus return, filters, product action bar and review.

### Local storefront review — 2026-12-12

Scope: the storefront changes, **not** a new Backend or deployment result. Node 22.22.3, npm 10.9.8, Linux Chromium 141.0.7390.0. Commands from `storefront/` unless noted:

| Check | Local evidence |
|---|---|
| `node scripts/audit-static.mjs --write` then `node scripts/audit-static.mjs` (root) | PASS: 698 bilingual keys, 507 frontend keys checked, 56 core and 17 Empire operations. Rails locale mirrors regenerated. |
| `npm test` | PASS: ESLint and TypeScript, no warnings or errors. |
| `NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY=pk_empire_ci_publishable_0123456789 npm run build` | PASS: Next production build using the workflow's public test value. Checked generated JS for preview-only catalogue names and basket key; none found. |
| `LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run test:preview` | PASS: 13/13 against keyless `next dev`. The two paths are sandbox-only; a normal Playwright installation does not need them. |
| Additional browser inspection (ad hoc, not a CI job) | 26 preview routes in both languages; no document-level horizontal overflow at 320, 390, 765, 1024 or 1320 px. axe-core 4.14.1 reported no violations in the scanned states (Dari desktop/mobile and English mobile). These are spot checks, not an accessibility certification. |
| Production UI dry run (ad hoc, **simulated** responses only) | Checked generic hero, collection/offer/wholesale ordering and next/previous links, sign-in/out, decimal pricing, discount add/remove, company/PO, localized address, delivery, non-session payment, completion retry, authentication return to RFQ and localized budget input. No real accounts or orders created. |
| `npm run test:e2e`, RSpec and Docker | **NOT RUN locally** for this change. Require the real seeded stack or the corresponding CI jobs. Historical run links above do not cover this change. |

## Dashboards

`apps/dashboard` and `apps/seller-dashboard` (pnpm 11.13.1 per app):

```bash
cd apps/<app>
corepack pnpm install --frozen-lockfile
corepack pnpm typecheck && corepack pnpm lint && corepack pnpm test && VITE_BASE_PATH=/<base>/ corepack pnpm build
```

`frontend-ci.yml` runs a `dashboards` matrix (typecheck, lint, vitest contract tests, build). Run dashboard `tsc` alone if memory-constrained (it is heavy).

## End-to-End (Playwright) — CI Docker stack

`storefront/playwright.config.ts` + `storefront/e2e/`:

- `storefront.spec.ts`: home, language/direction persistence, product detail, cart qty/remove, login, full COD checkout (6 tests).
- `marketplace-journey.spec.ts` is the seventh test in the same Playwright run.
- `marketplace-journey.spec.ts`: live API journey — seller application → staff approval → seller product → staff publish → buyer COD checkout (`payment_status: authorized`, not captured) → staff capture/fulfil (`paid`) → seller balance → payout request → staff approve/complete → B2B company/catalog/tiered price/MOQ/PO → RFQ → quote → accept.

`.github/workflows/e2e-ci.yml` has two jobs:
- `browser`: builds `docker-compose.dev.yml`, waits for backend/storefront, runs `scripts/verify-runtime.mjs`, installs Chromium, runs Playwright.
- `production-image`: builds `docker-compose.yml`, smoke-tests HTTP + runtime, asserts COD/geography exist and demo data did **not** leak.

Both capture `migrate.log` and surface failure details via `scripts/annotate-log.mjs`; artifacts include compose logs and Playwright reports.

Run locally with Docker: `npm run test:e2e` (expects backend on `API_BASE_URL` and storefront on `E2E_BASE_URL`).

## Test data

`server/db/seeds/empire_seed.rb`: 34 provinces + districts, COD, publishable key, and **opt-in** demo seller/product/company/RFQ (`EMPIRE_SEED_DEMO=true`, dev/CI only). Demo identities are dev-only (`admin@empire.test`, `demo.seller@empire.test`, `demo.buyer@empire.test`); production never seeds them. The first admin is created from `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars.
