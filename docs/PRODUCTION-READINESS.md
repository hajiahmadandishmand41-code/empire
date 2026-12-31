# Production Readiness Runbook

Status on 2026-12-31: **the repository is prepared for a production launch; production itself is not launched.** No deployment, migration, seed, secret rotation, Vercel/Render setting change, domain change or payment activation was performed as part of this preparation. The repository gates are static: they read configuration files (and optionally a local `.env`), never a live Render, Neon or Vercel environment. A green gate is never a launch certificate.

Read [`DEPLOYMENT.md`](DEPLOYMENT.md) for the platform status and [`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md) for what is not implemented or not operationally proven.

## 1. Gates and what each one proves

Run locally (Node.js/npm only; the sandbox has **no Ruby, Bundler, PostgreSQL or Docker**):

```bash
npm ci
npm ci --prefix storefront
npm run audit:static        # translations, API contract, Gemfile.lock pins, schema, Blueprint, migration workflow
npm run audit:production    # NEW: production config gates (see below)
npm run frontend:test       # storefront ESLint + tsc --noEmit
npm run frontend:build      # Next.js standalone production build
node scripts/audit-exceptions.mjs   # reviewed, unexpired bundler-audit exceptions
```

`npm run audit:production` (`scripts/audit-production.mjs`) checks 100+ invariants across `render.yaml`, `docker-compose.yml`, `.github/workflows/production-migrate.yml`, `server/config/environments/production.rb`, `server/config/initializers/empire_runtime.rb`, `server/config/initializers/spree.rb` and `.env.example`: generated secrets, no demo/migrator credentials in the long-running runtime, SSL defaults, one-shot migration ordering, health checks, protected-environment boundaries, fail-closed runtime secrets, Afghan seed defaults and an empty-value env template. It runs in **Frontend CI** on every `main`/`arena/*` push and PR. Its JSON output always includes `deployment_verified: false`, the number of unchecked checklist items, and the open blockers (currently the Free Render plan, the unpinned `SPREE_HOST`, and the operator checklist).

On a machine that holds the **real** production `.env` (never in a public CI log, never committed):

```bash
npm run preflight:env       # scripts/audit-production.mjs --env
```

It validates that required secrets exist and are long enough, that SSL is on, that `SPREE_HOST` is a real host, that demo/CI/placeholder credentials are gone, that no database or migrator URL sits in a local `.env`, and — for `*.onrender.com` hosts — that S3-compatible object storage is configured. **It never prints a value**, only key names and pass/fail results. `.env.example` and `npm run env:bootstrap` produce development values; do not use them as production secrets.

Evidence that only GitHub Actions can produce here (record the run URLs and commit SHA before launch):

| Workflow | Evidence |
| --- | --- |
| `frontend-ci.yml` | lint, typecheck, production build, static audits, dashboard contract tests/builds, production config gates |
| `backend-ci.yml` | RuboCop, full migrations, schema drift, seed idempotence, RSpec, Brakeman, bundle-audit, patched Ruby 4.0.10 enforcement |
| `e2e-ci.yml` | development Docker stack E2E, production-image stack (migrate/seed/health/API proxy, no demo leak, Ruby and Spree pins), Playwright |
| `production-migrate.yml` | the only production database migration path: manual dispatch from `main`, protected `empire-production` environment |

Queued or in-progress runs are not passes. Local absence of Ruby/PostgreSQL/Docker is reported as NOT RUN / BLOCKED, never as PASS.

## 2. Environment variable ownership

**Exactly one** place owns each credential. Never copy a database URL into a frontend project.

| Variable | Where | Secret? | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | Render service (`sync: false`) | yes | least-privilege `empire_app` role, TLS, direct/unpooled until pooling is proven |
| `NEON_MIGRATION_DATABASE_URL` | GitHub Actions environment `empire-production` | yes | `empire_migrator` role; never in Render or any frontend |
| `SECRET_KEY_BASE`, 3 × `ACTIVE_RECORD_ENCRYPTION_*` | Render `generateValue: true` | yes | generate once, back up, **never rotate after data is encrypted** |
| `MISSION_CONTROL_USER` / `MISSION_CONTROL_PASSWORD` | Render | password: yes | HTTP Basic auth for `/jobs`; without both the dashboard stays locked |
| `RAILS_FORCE_SSL`, `RAILS_ASSUME_SSL` | Render `true` | no | TLS is terminated by the platform |
| `RAILS_LOG_LEVEL`, `WEB_CONCURRENCY`, `RAILS_MAX_THREADS`, `JOB_THREADS`, `JOB_IMAGE_THREADS` | Render | no | currently sized for the 512 MB Free instance; revisit with the production compute decision |
| `SPREE_HOST` | Render (manual, `sync: false`) | no | canonical host for generated URLs; otherwise `RENDER_EXTERNAL_HOSTNAME` is used |
| `SMTP_HOST/PORT/USERNAME/PASSWORD/FROM_ADDRESS`, `SENTRY_DSN`, `MEILISEARCH_URL`, `CDN_HOST` | Render (when used) | credentials: yes | optional; no external service is contacted by default |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_BUCKET` | Render (or the matching provider's `S3_*` / `CLOUDFLARE_*` / `OVH_*` / `DO_SPACES_*` set) | credentials: yes | required on ephemeral filesystems; see `server/config/storage.yml` |
| `API_INTERNAL_URL` | Storefront Vercel project (`empire-dprj`), build arg **and** runtime | no | server-side rewrite target; Next bakes it at build time; never browser-facing |
| `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY` | Storefront Vercel project | no (public) | Store API publishable key created by the seed |
| `VITE_SPREE_API_URL` | Admin (`empire`) and Seller (`empire-ljxs`) Vercel projects | no | needed at build time for separate origins |
| `STOREFRONT_IMAGE_HOSTS`, `STOREFRONT_FRAME_ANCESTORS`, `STOREFRONT_DEV_ORIGINS` | Storefront Vercel project | no | optional; dev origins ignored in production builds |
| `EMPIRE_ADMIN_EMAIL`, `EMPIRE_ADMIN_PASSWORD` | GitHub Actions environment `empire-production` | yes | only for the one-time initial seed; remove after use |

The Storefront uses same-origin relative `/api/*` calls rewritten by `storefront/next.config.ts`; it needs **no** browser-to-Backend CORS. The two Vite dashboards call `/api/v3/admin/*` and `/api/v3/seller/*` cross-origin and must be listed as **exact HTTPS origins** in Spree Settings → Allowed Origins (`Spree::AllowedOrigin`). Never use a wildcard with credentials; CORS is not authorization — the Seller API still requires the seller JWT and `X-Spree-Seller-Id`.

## 3. Ordered go-live sequence

1. **Freeze a release commit** whose Frontend CI, Backend CI and E2E CI runs are all PASS. Record the SHA and run URLs.
2. **Verify the database owner**: identify the authoritative Vercel Marketplace Neon project/branch and region, confirm its TLS/direct connection, inspect whether it already holds a Spree store or real customer/financial data, and prove a backup/restore. Create separate runtime (`empire_app`) and migration-owner (`empire_migrator`) roles. Do not create a replacement Render Postgres database and do not use credentials from any separately connected Neon account.
3. **Create the GitHub environment** `empire-production` with required reviewers and the secrets above. Confirm only `main` can dispatch `production-migrate.yml`.
4. **Make the explicit compute decision.** `render.yaml` currently requests `plan: free` (Frankfurt, 0.1 CPU / 512 MB, cold starts, ephemeral filesystem, no persistent disk, no one-off jobs, no backups). It is staging/smoke-test only. `scripts/audit-static.mjs` deliberately enforces that plan; changing it is an infrastructure decision with its own review, not a config edit hidden in a code PR.
5. **Configure the Backend service**: manual `DATABASE_URL`, generated secrets, `SPREE_HOST`, SSL, object storage + verified `AWS_BUCKET`, SMTP/mail-from, optional Sentry/Meilisearch/CDN, Mission Control credentials. Confirm `/up` health check and `autoDeployTrigger: off`.
6. **Run the protected migration** once from `main`. Use `seed_initial_data=true` only for a new, empty database; the workflow refuses to seed when `Spree::Store.exists?`. The seed container now receives `STORE_COUNTRY=AF`, `STORE_LOCALE=fa`, `STORE_CURRENCY=AFN`: Spree 6.0.4's `Spree::Seeds::AdminUser` calls `Spree::Stores::ProvisionDefaults`, which builds the default market, warehouse and delivery zones from those values. The Empire seed later updates Store columns only, so omitting them would permanently provision US defaults. `scripts/audit-static.mjs` enforces this.
   - The seed prints `Empire publishable key: …` (a **public** key, not a secret). Copy that token into `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY`. If the database already had a store, read the existing publishable key from Spree Settings → API keys instead of re-seeding.
7. **Configure the three frontends** with their exact variables above, rebuild/redeploy them, and only **after** the database owner has identified the connected Neon/S3 resources and the Backend connection is proven, remove the unnecessary database/object-storage integration variables from the frontend projects. Decide the custom-domain and Vercel SSO-protection posture: the default `vercel.app` URLs are currently SSO-protected and are not a public launch setup. Add the exact dashboard origins to Allowed Origins.
8. **Deploy `empire-backend` manually in Render** after the migration workflow reports PASS. Auto-deploy is off precisely so a push cannot outrun the schema.
9. **Smoke-test the live stack** (the same surfaces as `scripts/verify-runtime.mjs --production`): `/up`, `GET /api/v3/store/products` with `X-Spree-Api-Key`, `/dashboard`, `/sellers`, the storefront's same-origin `/api/v3/store/products` proxy, admin/seller login, `/jobs` HTTP Basic auth, an Active Storage upload, an outbound email, a Solid Queue job, and a cold-start wake-up. Do not load real customer or financial data until step 4's compute decision is implemented.
10. **Post-launch**: verify log aggregation/Sentry, monitor OOM/restarts and job backlogs, re-test restore from a real backup, review rate limiting and the nonce-based CSP follow-up, and complete legal review before enabling any payment gateway.

## 4. Rollback and safety rules

- Render auto-deploy is off: to roll back code, manually redeploy the previous known-good deploy. No push automatically changes production.
- Schema changes are forward-only via the protected workflow; never restore an older database snapshot over a newer schema without an explicit migration/restore plan.
- Keep `SECRET_KEY_BASE` and all Active Record encryption keys unchanged: rotating them makes existing encrypted rows unreadable.
- Never run `db:seed` as a routine deployment step, never enable `EMPIRE_SEED_DEMO` in production, and never place `SECRET_KEY_BASE_DUMMY` in the long-running service (it is confined to the one-shot migration/seed containers).
- Free Render services have no backups; backup/restore verification is a hard precondition for real data.

## 5. Open blockers (owner actions, not code)

- Production compute plan and an actual `empire-backend` deployment; the checked-in Blueprint is Free/staging-only.
- Authoritative Neon project/branch/region, role separation, backup/restore proof, existing-data review.
- GitHub `empire-production` environment, required reviewers and secrets; no production migration or seed has run.
- CORS allowed origins, custom domains/SSO decision, and removal of unnecessary frontend integration credentials.
- SMTP, object storage and monitoring connected and proven; payment gateway legal review; no real gateway or carrier connected.
- The three Vercel projects have `READY` deployments but required application variables were absent in the last recorded environment inspection; API connectivity remains unproven.

None of these can be closed by a static gate. Tick them off in the [`DEPLOYMENT.md` checklist](DEPLOYMENT.md#production-checklist) only with real evidence.

## 6. What this preparation changed

- Fixed the one-time production seed to provision Afghanistan defaults (`AF`/`fa`/`AFN`) before Empire's seed runs, with a static guard in `scripts/audit-static.mjs`.
- Added `scripts/audit-production.mjs` (`npm run audit:production` / `npm run preflight:env`) and wired the static gate into Frontend CI.
- Documented deployment-only variables in `.env.example` (`EMPIRE_IMAGE_TAG`, `EMPIRE_SEED_DEMO`, S3-compatible storage keys) without adding any secret values.
- Added this runbook and updated the deployment checklist. Spree remains pinned to 6.0.4, no core fork, no secrets committed, no deployment performed.
