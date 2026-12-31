# Deployment

**Go-live runbook:** [`PRODUCTION-READINESS.md`](PRODUCTION-READINESS.md) lists the gates, the per-service environment variable ownership, the ordered launch sequence, rollback rules and the current owner-only blockers. This file remains the record of platform status and the operator checklist.

## Target topology and current status

The approved target is four independently deployable parts:

1. **Backend** — central Rails + Spree Modular Monolith.
2. **Storefront** — Next.js customer application.
3. **Admin Dashboard** — Vite/React application in `apps/dashboard`.
4. **Seller Dashboard** — Vite/React application in `apps/seller-dashboard`.

The Vercel account currently has three Production-target deployments in `READY` state on `main` commit `2659875854bbf88a0f2ac5f0ca2979bec990fba8` (2026-12-12): Storefront (`empire-dprj`, Next.js), Admin Dashboard (`empire`, Vite with `@spree/dashboard 6.0.4`), and Seller Dashboard (`empire-ljxs`, Vite with `@spree/seller-dashboard 6.0.4`). Their deployment records report region `iad1`. This confirms deployment builds, not end-to-end API readiness. The selected Render workspace was rechecked on 2026-12-16: it contains three unrelated web services, no Empire Backend service and no Render PostgreSQL instance. The current Vercel project records list only `vercel.app` domains, no custom domains, and SSO protection `all_except_custom_domains`; the default URLs remain SSO-protected and are not a public launch setup.

A live environment-metadata inspection on 2026-12-16 (with decryption disabled) found **32 environment-variable records in each** of the three frontend projects. The records include database credentials/settings (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `PGPASSWORD`, `POSTGRES_PASSWORD`, `PGUSER`), AWS/S3 credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`), and Neon Auth/Data API/AI Gateway variables (`NEON_AI_GATEWAY_TOKEN`, etc.); the records are marked sensitive and are attached to Preview and/or Production. The secret values were not read. This does **not** prove the values are bundled into browser JavaScript, but it does give frontend build/server environments credentials they do not need. Do not remove them until the owner identifies the connected Neon/S3 resources and the replacement Backend connection is verified; then remove the unnecessary credentials from all three frontend projects. The required application variables `API_INTERNAL_URL`, `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY`, and `VITE_SPREE_API_URL` are still absent from the current project environment inventories. A `READY` Production deployment does not prove that the frontends can reach the Backend.

## Local / CI stack (Docker Compose)

```bash
npm ci
npm run env:bootstrap          # creates .env with random local secrets (refuses to overwrite)
docker compose -f docker-compose.dev.yml up -d --build
```

- `docker-compose.dev.yml` builds `server/Dockerfile` (target `dev`), bind-mounts `server/`, runs migrate + seed (demo enabled), PostgreSQL 18, Mailpit, and the storefront. Demo accounts are enabled **only** here (`EMPIRE_SEED_DEMO=true`).
- `docker-compose.yml` is the production-image stack: same Dockerfile/Gemfile.lock, production target, **no demo seed**, HTTPS defaults. CI's `production-image` job asserts demo data did not leak.
- Both stacks build from `server/Dockerfile` (checked by `scripts/audit-static.mjs`); neither uses a prebuilt stock Spree image that would ignore local code.

The Spree CLI (`npx spree …`) wraps the local compose files for humans; CI calls Docker commands with explicit `-f` files.

## Backend on Render with Neon

The Render Blueprint is `render.yaml`. It defines only the Empire Backend service; it does **not** create a Render Postgres database.

- Render region: **Frankfurt**.
- Render service: `empire-backend`, Docker build from the repository root using `server/Dockerfile`.
- Auto-deploy: **off**. A production deploy is a deliberate step after a successful database migration.
- Current requested compute in the Blueprint: `free` (0.1 CPU / 512 MB RAM). This is **staging/smoke-test only**, not production. Render Free services sleep after 15 minutes without inbound traffic, may take about a minute to wake, have ephemeral filesystems, and share 750 free instance-hours per workspace/month. Free web services cannot use persistent disks or SSH/one-off jobs. Render may also suspend a Free service that initiates unusually high external traffic, including database or object-storage access. Spree/Rails memory and CPU fit are not yet proven; monitor OOM/restarts and upgrade before real customers or financial data.

### Neon Marketplace connection

The Neon integration is installed through **Vercel Marketplace** in the `eshop4` team. The live Vercel account configuration identifies the integration as `neon`, installation source `marketplace`, and billing plan `Free`. Environment metadata on the three Empire Vercel projects includes Marketplace-managed PostgreSQL credentials and Neon storage credentials. Secret values were not read.

This confirms the Marketplace integration and its injected environment records; it does **not** by itself verify the database schema, the selected Neon region, existing production data, role privileges, or which project/branch is the authoritative Empire database. The standalone Neon account connected to the assistant is a different account and must not be used to infer the Marketplace resource's contents.

Before connecting Render:
1. Identify the authoritative Marketplace Neon project and branch from the Vercel Marketplace/Neon resource UI. Verify its region; the current integration metadata inspected through Vercel did not expose the selected region.
2. Verify that the database contains the intended Empire/Spree schema and determine whether it is empty or contains customer/order/financial data. Never run the optional initial seed against a database that already has a Spree store.
3. Verify a least-privilege runtime role for Rails and a separate migration-owner role for the protected GitHub Actions workflow. Do not use an owner/admin URL as the Rails runtime credential.
4. Use a direct/unpooled connection string initially unless pooled Neon connections have been explicitly tested with Rails, Active Record, Solid Queue, Solid Cache and Solid Cable. Require TLS.
5. The Marketplace also injects S3-compatible storage credentials. The Rails storage configuration needs the bucket name (`AWS_BUCKET`) as well as the Marketplace endpoint, region and credentials. The bucket name is not present in the inspected environment-key inventory; confirm it in the Marketplace resource before enabling uploads.

Do not create a replacement Render Postgres database. Do not use credentials from the assistant's separately connected Neon account.

### Render environment

The Blueprint generates `SECRET_KEY_BASE`, the three `ACTIVE_RECORD_ENCRYPTION_*` keys and the Mission Control password. Preserve these values; never rotate encryption keys after data is encrypted.

Set `DATABASE_URL` manually in the Render service Environment page using the verified least-privilege Marketplace Neon runtime role. Keep the elevated migration URL only in the protected GitHub Actions environment. The Rails app falls back to Render's `RENDER_EXTERNAL_HOSTNAME` when `SPREE_HOST` is not set.

For persistent uploads on the Free Render instance, configure the Marketplace S3-compatible storage credentials and verified `AWS_BUCKET`. Do not rely on local Active Storage files: Render Free's filesystem is ephemeral.

### Protected production migrations

Production schema changes are run by `.github/workflows/production-migrate.yml`, manually dispatched from `main`.

Before using it, a repository administrator must create the GitHub Actions environment named `empire-production`, configure required reviewers, and add these environment secrets:

- `NEON_MIGRATION_DATABASE_URL`: direct/unpooled Neon URL for `empire_migrator`.
- `EMPIRE_ADMIN_EMAIL` and `EMPIRE_ADMIN_PASSWORD`: only needed for the one-time initial seed.

The workflow builds the exact Backend Docker image and runs the migration command against Neon from the protected GitHub runner. It never places the migrator URL into Render. For a new, empty database, select the optional `seed_initial_data` input once; the workflow refuses to seed if a Spree store already exists. The Empire seed updates the default store configuration, so it must not be used as a routine deployment command.

The seed container receives `STORE_COUNTRY=AF`, `STORE_LOCALE=fa` and `STORE_CURRENCY=AFN`. In Spree 6.0.4, `Spree::Seeds::AdminUser` calls `Spree::Stores::ProvisionDefaults` while creating the first admin, which builds the default market, warehouse and delivery zones from those values; without them the store is provisioned for the US and the later Empire seed (which only updates Store columns) cannot repair those dependent records. `scripts/audit-static.mjs` fails if the workflow loses these variables. The seed prints the public publishable key (`Empire publishable key: …`); copy that token into the Storefront's `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY`.

After the migration workflow reports **PASS**, manually deploy `empire-backend` in Render. The Blueprint has auto-deploy disabled to prevent a code push from deploying before the migration step.

### Initial production setup and rollout

1. Verify the existing Vercel Marketplace Neon project/branch, region, schema, existing data and role privileges; do not create another database by assumption.
2. Confirm the Marketplace S3 bucket and storage configuration before enabling product uploads.
3. Create/verify the GitHub environment `empire-production`, required reviewers and migration secrets.
4. Plan and review the Render Free Blueprint. Treat it as staging only; review the resource plan and required manual values before approval.
5. Set the verified least-privilege runtime `DATABASE_URL` in Render; keep the migration-owner URL only in GitHub Actions.
6. Run protected migrations only after confirming the database target and backup state. Use initial seed only on a new, empty database.
7. Deploy and smoke-test the Free service; test health, auth, seller isolation, uploads, background jobs and cold starts. Do not load real customer or financial data.
8. Before production, upgrade compute and complete backup/restore, security, API connectivity, monitoring and domain checks. Never configure a database URL in a frontend.

Do not migrate or relabel existing financial/customer data without first locating the actual Marketplace Neon database and taking a verified backup. On 2026-12-16, the selected Render workspace contained three unrelated web services, no Empire Backend service, no Render Postgres instance and no approved Blueprint.

## Cross-origin Admin and Seller Dashboards

The standalone Vite applications call the central Backend from their own browser origins:

- Admin Dashboard calls `/api/v3/admin/*`.
- Seller Dashboard calls `/api/v3/seller/*`.

The Backend CORS middleware must allow both namespaces using the same exact `Spree::AllowedOrigin` allowlist and credentialed requests. Add only the exact HTTPS origins for the deployed Admin and Seller hosts under Spree Settings → Allowed Origins. Do not use wildcard origins with credentials. CORS is not authorization: the Seller API must still validate the seller JWT and `X-Spree-Seller-Id` for every request.

The Storefront uses same-origin browser requests and Next.js server-side rewrites to `API_INTERNAL_URL`; it does not need direct browser-to-Backend CORS access under this topology.

## Storefront on a Next.js host

```bash
cd storefront
npm ci
npm run build      # standalone output
```

- Set `API_INTERNAL_URL` to the Backend's internal URL (server-side rewrite target; never exposed to the browser). Next.js bakes rewrite destinations at build time: pass it as a Docker build arg as well as runtime environment (`storefront/Dockerfile` defaults to `http://web:3000` for Compose).
- Set `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY` to the Store API publishable key (public, not a secret).
- Browser requests stay relative (`/api/*`); `next.config.ts` rewrites them to the Backend. Do not point browser code at `localhost`.
- Alternatively build `storefront/Dockerfile` and run the standalone server on port 3001.
- `STOREFRONT_FRAME_ANCESTORS` overrides the CSP `frame-ancestors` value (default `'self'`). Set it only when a first-party portal embeds the store.
- `STOREFRONT_DEV_ORIGINS` (comma separated) lists hosts `next dev` may serve `/_next/*` to; it is ignored in production builds.

## Admin and Seller Dashboards

The Vite applications are built independently:

```bash
cd apps/dashboard
corepack pnpm install --frozen-lockfile
corepack pnpm build

cd ../seller-dashboard
corepack pnpm install --frozen-lockfile
corepack pnpm build
```

Each deployment must use its matching app root and an API proxy/origin that points to the central Backend. The current mapping is confirmed by the installed build dependencies: `empire` is Admin (`@spree/dashboard`), and `empire-ljxs` is Seller (`@spree/seller-dashboard`). The Storefront is `empire-dprj` (Next.js).

- Admin and Seller require `VITE_SPREE_API_URL` at build time when hosted on separate Vercel origins. The API must allow the exact HTTPS dashboard origins under Spree Settings → Allowed Origins.
- Storefront requires server-side `API_INTERNAL_URL` for its Next.js rewrites and `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY` for Store API requests.
- These variables are currently absent from the project-level environment inventories. All three projects also currently receive Neon database/Auth/object-storage integration variables; those must be removed only after the database owner identifies and verifies the actual Vercel-managed database and a replacement Backend connection is proven. Never expose database credentials to browser bundles.



## Production checklist

On 2026-12-31 the local gates passed on this branch: `npm run audit:static`, `npm run audit:production`, `scripts/audit-exceptions.mjs`, storefront lint/typecheck and the Next.js production build. Frontend/Backend/E2E CI evidence for the release commit must still be collected from GitHub Actions (the sandbox has no Ruby, PostgreSQL or Docker). The gates prove configuration consistency only: **`deployment_verified: false`** remains in the production gate output, and every item below is still an operator action with real evidence.

- [ ] Release commit recorded with Frontend CI, Backend CI and E2E CI run URLs (all PASS) and `npm run audit:production` PASS
- [ ] `npm run preflight:env` PASS on the machine holding the real production `.env`; no demo/CI/placeholder credentials, no database URL in a local `.env`
- [ ] Verified Vercel Marketplace Neon project/branch/region; runtime and migrator roles separated
- [ ] Runtime URL exists only in Render; migrator URL exists only in the protected GitHub Actions environment
- [ ] GitHub environment `empire-production` has required reviewers and correct secrets
- [ ] Backup/restore tested before real customer or financial data is loaded
- [ ] Render service deployed manually only after migration workflow passes
- [ ] Real `SECRET_KEY_BASE` and encryption keys generated, backed up, never rotated after data is encrypted
- [ ] `RAILS_FORCE_SSL` / `RAILS_ASSUME_SSL` true; canonical host verified (Render hostname fallback or explicit `SPREE_HOST`)
- [ ] CORS allows only the exact approved Admin and Seller dashboard origins; Storefront API requests stay same-origin through the Next.js rewrite unless that design is deliberately changed
- [ ] `API_INTERNAL_URL`, `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY` and `VITE_SPREE_API_URL` set for the right projects; publishable key copied from the seed output
- [ ] Unnecessary Neon/S3/Auth integration variables removed from all three frontend projects after the DB owner identifies the resources and the Backend connection is proven
- [ ] Custom domains and Vercel SSO-protection posture decided for a public launch (default URLs are SSO-protected)
- [ ] SMTP, object storage, optional Meilisearch/CDN/Sentry configured if used
- [ ] Live smoke test: `/up`, Store API, `/dashboard`, `/sellers`, storefront API proxy, admin/seller auth, `/jobs`, upload, outbound mail, Solid Queue job, cold start
- [ ] Payment gateway only after legal review + sandbox proof
- [ ] No demo seed / demo credentials in production

## What is NOT done

- The Vercel Marketplace Neon integration and environment records are confirmed; the authoritative database project/branch, region, schema, roles, data ownership and S3 bucket still require verification.
- No Empire Backend service or approved Blueprint existed in the selected Render workspace on 2026-12-16.
- No production migration or seed executed.
- No Empire Backend deployment exists yet. The Render Free Blueprint configuration is for staging/smoke tests only, not production. The three Vercel frontends have `READY` Production-target deployments on `main` commit `2659875854bbf88a0f2ac5f0ca2979bec990fba8`, but remain SSO-protected on default domains; API connectivity and required environment-key presence still require verification.
- No Vercel project settings or frontend environment variables changed.
- Real production compute was never approved: the checked-in Blueprint remains Free/staging-only, and the production configuration gate reports that as an open blocker.
- No real payment gateway or carrier connected.
- Backup automation and restore procedure still require operational verification.
- The 2026-12-31 preparation added static production gates, the Afghan-defaults seed fix and the go-live runbook; it did not contact Render, Neon or Vercel, did not change secrets, and did not deploy or migrate anything. See [`PRODUCTION-READINESS.md`](PRODUCTION-READINESS.md).
