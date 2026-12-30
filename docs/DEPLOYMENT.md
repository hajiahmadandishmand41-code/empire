# Deployment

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

## Backend on Render with Render Postgres (free staging only)

The Render Blueprint is `render.yaml`. It defines the Empire Backend service and references the already-created `empire-staging-db`; it does **not** create or adopt a database resource.

- Render region: **Frankfurt**.
- Render service: `empire-backend`, Docker build from the repository root using `server/Dockerfile`.
- Auto-deploy: **off**. A staging deploy is a deliberate step after the staging database migration succeeds.
- Current requested compute in the Blueprint: `free` (0.1 CPU / 512 MB RAM). This is **staging/smoke-test only**, not production. Render Free services sleep after 15 minutes without inbound traffic, may take about a minute to wake, have ephemeral filesystems, and share 750 free instance-hours per workspace/month. Free web services cannot use persistent disks or SSH/one-off jobs. Render may also suspend a Free service that initiates unusually high external traffic, including database or object-storage access. Spree/Rails memory and CPU fit are not yet proven; monitor OOM/restarts and upgrade before real customers or financial data.

### Render Postgres staging connection

The CEO selected Render PostgreSQL for Empire, with the current scope restricted to free staging and no real customers. The separately created `empire-staging-db` resource is available in Frankfurt, PostgreSQL 18, 1 GB. It expires on **2027-01-29 UTC**, 30 days after creation. Free Postgres has no backups, no managed connection pooling, and can be restarted or unavailable during maintenance. Do not store real customer, seller, order, payment, or financial data in it. Export test data before expiration if it must be retained. <https://render.com/docs/free>

The Render Blueprint references this existing database through `fromDatabase` and exposes its internal connection URL as the Rails runtime `DATABASE_URL`. The GitHub Actions migration workflow uses the external URL with TLS (`sslmode=require`) stored as `EMPIRE_STAGING_DATABASE_URL` in the protected GitHub Environment `empire-staging`. **Important security limitation:** these two URLs currently use the same Render-managed default PostgreSQL user and password; the internal/external host difference is network-path separation, not database-role separation. This is accepted only for this disposable staging database with no real customer, seller, order, payment, or financial data. Before any production use, create a restricted runtime database role distinct from the migration/owner role, use that role only in the Render runtime `DATABASE_URL`, and keep elevated migration credentials only in a protected migration environment. This PR does not implement production role separation. Render's default external IP allowlist permits all source IPs, so the migration URL must remain a protected secret. Never put it in Vercel or expose it in browser code. <https://render.com/docs/blueprint-spec> <https://render.com/docs/postgresql-creating-connecting> <https://render.com/docs/postgresql-credentials>

### Staging migration and initial admin

`.github/workflows/staging-migrate.yml` is manually dispatched from `main` and restricted to the protected `empire-staging` environment. Configure the environment with:

- `EMPIRE_STAGING_DATABASE_URL`: the Render external connection URL with `sslmode=require`; this is used only by the GitHub-hosted migration runner.
- `EMPIRE_ADMIN_EMAIL` and `EMPIRE_ADMIN_PASSWORD`: only needed when the one-time initial seed is explicitly selected.

The workflow builds the pinned Backend image, runs migrations, and optionally seeds an empty database. The seed refuses to run if a Spree store already exists and passes Afghanistan defaults (`AF`, `fa`, `AFN`) into Spree's first-run provisioning. The initial seed is not enabled by default. Do not create the admin until the CEO supplies the intended admin email and stores the password directly in GitHub Environment Secrets.

### Production boundary

The existing `.github/workflows/production-migrate.yml` remains unchanged and still refers to the legacy Neon secret. It is not part of this Render staging setup and must not be run as part of staging work. A production database migration workflow, production Render service, production data migration, DNS/domain activation, and any merge into `main` require separate CEO approval.

No Render Backend service has been created or deployed yet. The existing Blueprint `empire-free-staging` is still un-applied; the current PR prepares its staging database reference and workflow. Review the Render plan before approving the Blueprint sync.

### Initial staging rollout

1. Configure the GitHub Environment `empire-staging` and set `EMPIRE_STAGING_DATABASE_URL` to the Render **external** connection URL with TLS (`sslmode=require`). Do not send the URL in chat. No admin secrets are needed for a migration-only run.
2. Wait until the infrastructure PR is reviewed, all required CI checks pass, and the CEO separately approves its merge. The staging migration workflow is intentionally available from `main` only.
3. From `main`, manually run **Staging Database Migration** with `seed_initial_data=false`. Do not create the Render Backend service yet. Continue only after the workflow reports a genuine `PASS`.
4. Only if an initial admin account is needed, add `EMPIRE_ADMIN_EMAIL` and `EMPIRE_ADMIN_PASSWORD` directly to the protected GitHub Environment Secrets. Then run the guarded one-time seed on the empty staging database; never send the password in chat.
5. After migration (and optional one-time seed) succeeds, plan the Render Blueprint and inspect the proposed change. It must create only the free Frankfurt `empire-backend` web service and reference the existing `empire-staging-db`; it must not create or modify production resources. Approve the Blueprint sync only after reviewing that exact plan.
6. The initial service deployment is part of creating the Blueprint-managed service. `autoDeployTrigger: off` prevents later automatic deployments on pushes; it does not replace the initial deployment. Verify the first deploy, `/up`, database connectivity, authentication, seller isolation, and logs. Do not run migrations from the web service.
7. Export any needed test data before 2027-01-29. Upgrade or recreate a fresh staging database only after an explicit decision; never use this Free database for production.

The Vercel projects still have their previous environment-variable records, including legacy Neon/AWS entries. They have not been removed because the authoritative storage and credential usage has not yet been verified. No Vercel secret values were read.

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

- [ ] Verified Vercel Marketplace Neon project/branch/region; runtime and migrator roles separated
- [ ] Runtime URL exists only in Render; migrator URL exists only in the protected GitHub Actions environment
- [ ] GitHub environment `empire-production` has required reviewers and correct secrets
- [ ] Backup/restore tested before real customer or financial data is loaded
- [ ] Render service deployed manually only after migration workflow passes
- [ ] Real `SECRET_KEY_BASE` and encryption keys generated, backed up, never rotated after data is encrypted
- [ ] `RAILS_FORCE_SSL` / `RAILS_ASSUME_SSL` true; canonical host verified (Render hostname fallback or explicit `SPREE_HOST`)
- [ ] CORS allows only the exact approved Admin and Seller dashboard origins; Storefront API requests stay same-origin through the Next.js rewrite unless that design is deliberately changed
- [ ] SMTP, object storage, optional Meilisearch/CDN configured if used
- [ ] Payment gateway only after legal review + sandbox proof
- [ ] No demo seed / demo credentials in production

## What is NOT done

- The Vercel Marketplace Neon integration and environment records are confirmed; the authoritative database project/branch, region, schema, roles, data ownership and S3 bucket still require verification.
- No Empire Backend service or approved Blueprint existed in the selected Render workspace on 2026-12-16.
- No production migration or seed executed.
- No Empire Backend deployment exists yet. The Render Free Blueprint configuration is for staging/smoke tests only, not production. The three Vercel frontends have `READY` Production-target deployments on `main` commit `2659875854bbf88a0f2ac5f0ca2979bec990fba8`, but remain SSO-protected on default domains; API connectivity and required environment-key presence still require verification.
- No Vercel project settings or frontend environment variables changed.
- No real payment gateway or carrier connected.
- Backup automation and restore procedure still require operational verification.
