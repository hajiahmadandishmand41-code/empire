# Deployment

## Target topology and current status

The approved target is four independently deployable parts:

1. **Backend** — central Rails + Spree Modular Monolith.
2. **Storefront** — Next.js customer application.
3. **Admin Dashboard** — Vite/React application in `apps/dashboard`.
4. **Seller Dashboard** — Vite/React application in `apps/seller-dashboard`.

This is the approved target topology. The current Vercel account has three Production-target deployments in `READY` state on `main` commit `837c0b1`: Storefront (`empire-dprj`, Next.js), Admin Dashboard (`empire`, Vite with `@spree/dashboard 6.0.4`), and Seller Dashboard (`empire-ljxs`, Vite with `@spree/seller-dashboard 6.0.4`). This confirms deployment builds, not end-to-end API readiness. No Empire Backend service is deployed on Render. All three Vercel projects currently have only default `vercel.app` domains, no custom domain, and SSO protection set to `all_except_custom_domains`; the default URLs are therefore not a public launch setup.

The current project-level Vercel environment inventories do not contain the required application connection variables `API_INTERNAL_URL`, `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY`, or `VITE_SPREE_API_URL`. No Vercel platform-level rewrite routes are configured; the Storefront's Next.js rewrites are a separate application-level setting. Do not treat the Production deployment state as proof that the frontends can reach the Backend.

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
- Neon region: **`fra1` (Frankfurt)**, to keep the database in the Backend region.
- Render service: `empire-backend`, Docker build from the repository root using `server/Dockerfile`.
- Auto-deploy: **off**. A production deploy is a deliberate step after a successful database migration.
- Initial compute baseline in the Blueprint: `1c-2g` (1 CPU / 2 GB RAM). This is a proposed minimum for evaluating Rails/Spree, not a statement that the service has been provisioned or that this size is sufficient under production load. Confirm current pricing and budget before approving the Blueprint.

### Neon Marketplace setup

1. **Do not treat the current Vercel Neon resource as the production Empire database.** The Vercel team currently has a Native Neon Marketplace resource named `neon-cinnabar-drum` (external resource ID `holy-haze-61092395`). Its recorded region is `iad1` and Managed Better Auth is enabled. Vercel currently attaches this resource to all three Empire frontend projects (`empire-dprj`, `empire`, and `empire-ljxs`) and syncs database, Neon Auth, and object-storage environment variables into their Preview and Production environments. The secret values were not read. The connected Neon management account cannot currently see this external resource ID, so its schema, roles, and actual data ownership remain unverified.
2. The separate Neon management account currently exposes a different project, `Jametulhoda` (`muddy-sea-79244633`, `aws-us-east-1`); its inspected schema is not the Empire/Spree schema. Do not use it as a substitute for the Vercel-managed resource.
3. Before connecting Render, the database owner must make the intended Neon project visible to the Neon management account and verify its schema and data owner. The target must be a dedicated Empire project in `fra1` (Frankfurt), with Managed Better Auth OFF and Realtime OFF.
4. Do not attach the database credentials to a customer-facing Vercel project. The Storefront and dashboards must never receive a database URL. If Marketplace requires a Vercel project selection, use an infrastructure-only project rather than one of the current Empire frontend projects.
5. Create two Neon roles:
   - `empire_app`: application runtime only. Grant the required DML permissions and sequence access; do not grant schema ownership or DDL.
   - `empire_migrator`: owns the application schema objects and is used only by the protected migration workflow. Grant the runtime role access to tables/sequences through explicit and default privileges.
6. Use direct/unpooled PostgreSQL URLs initially for both roles, with TLS required (`sslmode=require`). Consider Neon pooled connections for runtime only after Rails, Active Record, Solid Queue, Solid Cache and Solid Cable compatibility and connection limits have been tested.

The native Marketplace provisioning step is not performed by this repository Blueprint. Do not substitute the current Vercel-managed Neon resource (recorded in iad1 with Managed Better Auth enabled) or create Render Postgres in its place.

### Render environment

Set these values in the Render service Environment page:

- `DATABASE_URL`: direct Neon URL for `empire_app` only.
- `SPREE_HOST`: canonical public API hostname.
- `SECRET_KEY_BASE` and the three `ACTIVE_RECORD_ENCRYPTION_*` keys are generated by the Blueprint. Preserve them; never rotate encryption keys after data is encrypted.
- `RAILS_FORCE_SSL=true` and `RAILS_ASSUME_SSL=true` are declared in the Blueprint.

The elevated `empire_migrator` URL must **not** be stored in Render. It must not be present in the running Rails process.

### Protected production migrations

Production schema changes are run by `.github/workflows/production-migrate.yml`, manually dispatched from `main`.

Before using it, a repository administrator must create the GitHub Actions environment named `empire-production`, configure required reviewers, and add these environment secrets:

- `NEON_MIGRATION_DATABASE_URL`: direct/unpooled Neon URL for `empire_migrator`.
- `EMPIRE_ADMIN_EMAIL` and `EMPIRE_ADMIN_PASSWORD`: only needed for the one-time initial seed.

The workflow builds the exact Backend Docker image and runs the migration command against Neon from the protected GitHub runner. It never places the migrator URL into Render. For a new, empty database, select the optional `seed_initial_data` input once; the workflow refuses to seed if a Spree store already exists. The Empire seed updates the default store configuration, so it must not be used as a routine deployment command.

After the migration workflow reports **PASS**, manually deploy `empire-backend` in Render. The Blueprint has auto-deploy disabled to prevent a code push from deploying before the migration step.

### Initial production setup and rollout

1. Provision Neon through Vercel Marketplace in `fra1`; keep Better Auth and Realtime off.
2. Create the two roles and record their direct connection URLs in the correct secret stores.
3. Create the GitHub environment `empire-production`, add its required reviewers and secrets.
4. Plan and review the Render Blueprint. Do not approve it until the recurring compute cost and required environment values have been reviewed.
5. After the Render service exists, set its runtime `DATABASE_URL` to the `empire_app` URL and set `SPREE_HOST`.
6. Run the protected migration workflow from `main`; on the empty database, use the one-time seed option only after setting the admin secrets.
7. Manually deploy the Render service, then run backend smoke tests and backup/restore validation.
8. Only after Backend readiness, configure the Storefront and dashboard API origins and their public publishable key. Never configure a database URL in any frontend.

Do not migrate or relabel existing financial/customer data without first locating the actual source database and taking a verified backup. The current Render workspace inventory showed no PostgreSQL instance and no Empire Backend service; that does not prove that no database exists outside this Render workspace.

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

- [ ] Dedicated Neon project in the same region as Render; runtime and migrator roles separated
- [ ] Runtime URL exists only in Render; migrator URL exists only in the protected GitHub Actions environment
- [ ] GitHub environment `empire-production` has required reviewers and correct secrets
- [ ] Backup/restore tested before real customer or financial data is loaded
- [ ] Render service deployed manually only after migration workflow passes
- [ ] Real `SECRET_KEY_BASE` and encryption keys generated, backed up, never rotated after data is encrypted
- [ ] `RAILS_FORCE_SSL` / `RAILS_ASSUME_SSL` true; real `SPREE_HOST`
- [ ] CORS allows only the exact approved Admin and Seller dashboard origins; Storefront API requests stay same-origin through the Next.js rewrite unless that design is deliberately changed
- [ ] SMTP, object storage, optional Meilisearch/CDN configured if used
- [ ] Payment gateway only after legal review + sandbox proof
- [ ] No demo seed / demo credentials in production

## What is NOT done

- No Neon database provisioned.
- No Render Empire Backend service provisioned.
- No production migration or seed executed.
- No Empire Backend production deployment performed. The three Vercel frontends do have Production-target deployments, but they lack custom public domains and the required Backend API environment configuration.
- No Vercel project settings or frontend environment variables changed.
- No real payment gateway or carrier connected.
- Backup automation and restore procedure still require operational verification.
