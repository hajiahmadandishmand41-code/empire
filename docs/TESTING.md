# Testing

Empire requires real automated tests. A test is only reported as passing when it actually executed (locally or in GitHub Actions). The latest PASS/FAIL/NOT RUN/BLOCKED evidence is recorded in `docs/AUDIT-REPORT.md` and the PR comment.

## Static audit (local, no Ruby/Docker needed)

```bash
node scripts/audit-static.mjs          # gate
node scripts/audit-static.mjs --write  # regenerate server en/fa-AF YAML from storefront JSON
```

Checks: storefront locale key parity (140 keys), Dari script / no stray Latin, Pashto draft marker, backend `empire.*` key coverage, YAML parse + unique keys (locales and all workflows), compose build source (`server/Dockerfile`), API contract vs vendored Spree specs (37 core + 14 Empire operations), and exact `= 6.0.4` pins in both `Gemfile` and `Gemfile.lock`.

## Backend (RSpec) — CI / Docker only

Sandbox has no Ruby/PostgreSQL/Docker, so backend specs are **NOT RUN locally**. They run in `.github/workflows/backend-ci.yml` on Ubuntu with PostgreSQL 18 and Ruby 4.0.10:

1. `bundle install` (frozen; Gemfile and lock must agree on `= 6.0.4`)
2. `bin/rails db:create db:migrate` + migration status
3. `bin/rails db:seed` twice (idempotence)
4. Runtime boot / Empire extension proof (`scripts/verify-runtime.mjs`)
5. `bundle exec rspec` with CI-only SimpleCov instrumentation; Cobertura XML is uploaded as a non-gating `backend-coverage` artifact
6. `rubocop app spec` (offenses fail)
7. `brakeman` (warnings fail) and `bundle-audit` (advisories fail)

Spec areas: `spec/models/empire/*` (COD, seeds), `spec/services/empire/*` (accept quote, review payout), `spec/requests/empire/security_spec.rb` (auth, seller isolation, company scoping, payout review), `spec/requests/empire/api_quality_spec.rb` (all six collection endpoints, pagination defaults/limits/malformed and out-of-range inputs, empty collections, seller isolation, preserved payload fields, and SELECT-count guards for eager loading), `spec/models/spree/image_processing_exposure_spec.rb` (the image-processing exposure analysis described in `docs/SECURITY.md`: the `#apply` dispatch, Spree's config-only transformations, the resolved vips processor, and the media write schema asserted **separately for `create` and `update`** through `Admin::MediaController.request_params_schema`), and `spec/requests/active_storage_representations_spec.rb` (all **three** representation routes — `/representations/redirect/...`, `/representations/proxy/...` and the unprefixed `/representations/...` that Rails also routes to the redirect controller — each with a signed key that renders, a forged key and an unsigned key that must 404, plus a forged blob id and a tampered-signature case), and `spec/requests/empire/media_strong_parameters_spec.rb` (a real `PATCH /api/v3/admin/products/:id/media/:id` through the actual `params.permit` path: a permitted attribute persists while `resize_to_limit`/`saver`/`resize_to_fill` leave no trace), plus Spree's agent-tools contract spec. The suite was green (47 examples, 0 failures) at `8377f98`. The expanded coverage described here — `create`/`update` schema assertions, the proxy route, the forged-blob-id case — is newer than that run and is reported in the PR comment only once a run for its own commit has finished.

### Ruby 4.0.10 security patch and image-processing audit — evidence (@ `8377f98`)

Every row below comes from the runs for commit **`8377f98`**, so the table describes one tree rather than a mixture of runs. These runs predate the current round of changes (schema create/update coverage, the proxy route, the SECURITY/CI comment corrections); those are recorded separately below rather than folded into this table. Permalinks:

| Check | Status | Evidence |
|---|---|---|
| Ruby interpreter is 4.0.10 in the backend job | **PASS** | [Backend CI run 47868810145](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/47868810145), step 13 *Enforce the patched Ruby runtime* — fails the job unless `RUBY_VERSION` equals `server/.ruby-version` **and** is `>= 4.0.10` |
| Frozen install / `bundle check` | **PASS** | same run, step 6 *Locked dependency check* |
| RuboCop | **PASS** | same run, step 7 |
| migrations, migration status, schema drift | **PASS** | same run, steps 8–10 (no schema change) |
| seed + idempotence | **PASS** | same run, steps 11–12 |
| runtime boot proof (Spree 6.0.4) | **PASS** | same run, step 14 — emits `spree_pinned` |
| RSpec, whole suite | **PASS** | same run, step 15 — 47 examples, 0 failures, including the image-processing exposure spec and the representation-URL request spec **as they stood at `8377f98`** |
| Brakeman — no Ruby2Shell / CVE-2026-132825 | **PASS** | same run, step 18 (Brakeman 8.1.1, the release that adds the check). Scope: Brakeman reads the `.ruby-version` **file**, not the running interpreter — see `docs/SECURITY.md` |
| bundle-audit | **FAIL (expected, upstream-blocked)** | same run, step 19 — advisory db `682e784`, 1431 advisories; the only two findings are `image_processing` 1.14.0 GHSA-jm85-wxjw-3vv5 and GHSA-v99p-m5vm-fqqc. Both Critical. Not ignored, not suppressed. Down from 7 advisories on the base commit. See `docs/SECURITY.md` — **OPEN, CEO decision required.** |
| storefront lint / typecheck / build, dashboards | **PASS** | [Frontend CI run 47868809865](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/47868809865) |
| Docker dev stack + Playwright E2E | **PASS** | [E2E CI run 47868810130](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/47868810130), job `browser` |
| dev image runs Ruby >= 4.0.10 | **PASS** | same run, job `browser`, step *Development image runs the patched Ruby* |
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
