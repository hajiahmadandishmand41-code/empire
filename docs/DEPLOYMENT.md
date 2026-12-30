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
- Compute: **Free**, one instance only. This is staging/smoke-test only, not production.
- Later push-triggered deploys: **off**. The first reviewed Blueprint sync still creates and deploys the service.
- The service's startup command is `/bin/sh /rails/bin/render-start` (configured as the Docker `dockerCommand`). This script applies pending migrations using the database's internal URL before starting Puma.
- Free Render services sleep after 15 minutes without traffic, have limited CPU/RAM and ephemeral filesystems, and cannot use persistent disks, SSH, pre-deploy commands, or one-off jobs. A free web service can initiate private-network requests to a datastore in the same region. Monitor memory, restarts, cold starts, and logs; do not use this arrangement for real customers or financial data. <https://render.com/docs/free> <https://render.com/docs/deploys> <https://render.com/docs/private-network>

### Render Postgres staging connection

The CEO selected Render PostgreSQL for Empire, restricted to free staging with no real customers. The separately created `empire-staging-db` is available in Frankfurt, PostgreSQL 18, 1 GB. It expires on **2027-01-29 UTC**. Free Postgres has no backups and may be unavailable during maintenance. Do not store real customer, seller, order, payment, or financial data in it. Export any test data needed before expiration. <https://render.com/docs/free>

The Blueprint references this existing database through `fromDatabase` and passes its internal connection URL to the Backend as `DATABASE_URL`. The database currently has an empty external IP allowlist, so external clients such as GitHub-hosted runners cannot connect. **Do not open the database to all public IP addresses merely to make CI migrations work.** The Backend and database are both in Frankfurt and under the same Render workspace, so the Backend can use Render's private network; the Free instance can initiate that connection even though it cannot receive private network traffic. No external database URL or GitHub database secret is required for this staging setup. <https://render.com/docs/postgresql-creating-connecting> <https://render.com/docs/private-network>

**Important credential limitation:** the Render internal database URL currently uses the default database user. The internal and external hostnames are different network paths, not separate database roles. This is accepted only for this disposable, isolated staging database with no real data. Before production, create a restricted runtime role, use it only in the Backend runtime, and keep elevated migration credentials separate in a protected migration environment. This PR does not implement production role separation. <https://render.com/docs/postgresql-credentials>

### Staging migrations and optional initial seed

Render's Free plan does not provide pre-deploy commands or one-off jobs. To stay within the CEO's free-only constraint, `server/bin/render-start` runs `./bin/rails db:migrate` at each service startup, then starts the Rails server. Rails does nothing when the schema is already current. The Blueprint pins the service to one instance. This is a deliberate **staging-only compromise**; production should use a separately controlled migration task, not web-process startup migrations. <https://render.com/docs/deploys> <https://render.com/docs/free>

Initial seed is optional and disabled by default. For a first-run staging seed only:

1. In the Render Backend service environment, set `EMPIRE_STAGING_SEED_INITIAL_DATA=true`.
2. Add `ADMIN_EMAIL` and `ADMIN_PASSWORD` as secret environment variables directly in Render. Never send the password in chat.
3. Deploy the staging service. The startup script checks whether a Spree store already exists. It runs `db:seed` only when no store exists, with Afghanistan defaults (`AF`, `fa`, `AFN`).
4. After a successful seed, remove `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the Render environment and set `EMPIRE_STAGING_SEED_INITIAL_DATA=false`. The script also unsets these values before starting the long-lived Rails process, so the application process does not inherit the bootstrap password.
5. If a Spree store already exists, the script skips seeding. Do not use this mechanism to overwrite or reseed an existing store.

The free service has no shell/one-off command feature. If this guarded startup seed is unsuitable, use a paid one-off task or a separately approved temporary migration runner; that would require a separate cost/security decision.

### Production boundary

The existing `.github/workflows/production-migrate.yml` remains unchanged and still refers to the legacy Neon secret. It is not part of this Render staging setup and must not be run for staging. A production database migration workflow, production Render service, production data migration, DNS/domain activation, and any merge into `main` require separate CEO approval.

No Render Backend service has been created or deployed yet. The existing Blueprint `empire-free-staging` remains unapplied. Its latest plan proposes only one Free Frankfurt web service and references the existing staging database; review the plan before approving the Blueprint sync.

### Initial staging rollout

1. Complete review and required CI checks. The PR must then receive the CEO's separate approval before merging into `main`.
2. After merge, point the Blueprint back to `main`, keep auto-sync off, and create a fresh plan.
3. Review the plan: it must create only the Free Frankfurt `empire-backend` service, one instance, and reference the existing `empire-staging-db`. No second database or production resource may be created or changed.
4. Approve that exact Blueprint plan. The initial service deployment will run `server/bin/render-start`, which migrates the database over Render's private network before Puma starts.
5. Verify the deploy logs, `/up`, database connectivity, authentication setup, seller isolation, memory usage, and restarts. No migration is claimed as successful until logs and health checks prove it.
6. Run the guarded optional seed only if an initial Admin account/store is required, following the steps above.
7. Export any required test data before **2027-01-29 UTC**. Never promote this Free database or shared-role configuration to production.

No Vercel project environment variables, domains, SSO settings, or production resources are changed by this staging setup. Existing frontend Neon/AWS environment records remain untouched until their ownership and use are verified.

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
- [ ] Production Render service deployed manually only after a separately protected migration task passes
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
