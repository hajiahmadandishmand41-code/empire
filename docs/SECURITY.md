# Security

## Access control

- Spree 6.0.4 roles/permissions. Empire registers extra permission scopes in `server/config/initializers/empire.rb` (`rfqs`, `quotes`, `payout_requests`).
- Store API: publishable `pk_` key (`X-Spree-Api-Key`), customer JWT (`aud: store_api`), guest cart token (`X-Spree-Token`).
- Admin API: secret `sk_` key or admin JWT. Seller API: seller JWT **plus** `X-Spree-Seller-Id`; the store is derived from the seller and foreign seller ids are 404.
- Seller application creates a seller-only team membership; it never grants store staff roles, approval, or payouts.
- Company buyers are scoped by native company memberships; RFQ readability checks owner or company standing (`Rfq#readable_by?`).
- Payout review requires a staff reviewer (`Empire::ReviewPayoutRequest` raises unless the reviewer is a `Spree.admin_user_class`).

## Server-side validation

- ActiveRecord validations + strong parameters on every Empire endpoint. Client-side validation is UX only.
- Quote acceptance and payout review run inside transactions with row locks to prevent double-accept / double-review (`RecordNotUnique` / already-reviewed guards).

## Secrets management

- `SECRET_KEY_BASE`, Active Record encryption keys, DB password, API keys come from environment/secret manager. `.env` is gitignored; `.env.example` documents variables; `scripts/bootstrap-env.sh` generates random local secrets and refuses to overwrite an existing `.env`.
- `server/config/initializers/empire_runtime.rb` **fails closed in production** if required secrets are missing or shorter than 32 chars (asset builds with `SECRET_KEY_BASE_DUMMY` are exempt).
- No secrets committed to Git. CI uses clearly-labelled `ci-only-*` values.

## Encryption & transport

- Active Record encryption configured for sensitive Spree fields when the three encryption keys are set.
- Production defaults to HTTPS (`RAILS_FORCE_SSL`, `RAILS_ASSUME_SSL`); dev/CI disable them only for local HTTP smoke tests.
- Content Security Policy initializer present; parameter filtering configured.

## Tokens / sessions

- Spree JWT auth with audience separation (store vs admin/seller). Admin/seller refresh and logout read the HttpOnly refresh cookie only (not a body token).
- Guest carts are claimed with `X-Spree-Token`; address-book writes require the account owner.

## Injection / uploads

- Parameterized ActiveRecord queries; strong parameters prevent mass assignment.
- Uploads use ActiveStorage; production should set content-type/size limits and object storage.

## Audit trail

- `empire_payout_requests` records `reviewed_by`, `reviewed_at`, `rejection_reason`, and the native `payout_id`.
- Quote acceptance records the accepted quote and rejects competitors atomically.
- Native Spree ledgers (commissions, transfers, payouts) remain the financial source of truth.

## Dependency scanning

- `brakeman` and `bundler-audit` run in `backend-ci.yml` (warnings/advisories fail the job). Execution status is in `docs/TESTING.md`.
- Brakeman is **`8.1.1` or newer** on purpose. `8.1.0` ships no `Ruby2Shell` check at all, so it reported a clean scan for an interpreter that was vulnerable; `8.1.1` adds the check. A green Brakeman run on 8.1.0 is a false negative, not evidence.
- The Ruby interpreter is scanned by Brakeman's `Ruby2Shell` check (CVE-2026-132825, plus the six Regexp/String advisories of 2026-11-18). All seven are fixed in Ruby `4.0.10`, which is the pinned runtime everywhere (`.ruby-version`, `server/Dockerfile`, `backend-ci.yml`, `Gemfile.lock`).

### Ruby upgrade of 2026-12 (4.0.9 → 4.0.10)

`4.0.9` was vulnerable to CVE-2026-132825 / GHSA-34m4-m9fh-gqp5 and six sibling Regexp/String flaws (heap and integer overflows, double free, out-of-bounds reads; some are RCE-capable per the [Ruby advisory](https://www.ruby-lang.org/en/news/2026/11/18/multiple-vulnerabilities-in-regexp-and-string/)). The runtime is now `4.0.10` in development, CI and production, and the `ruby:4.0.10-slim` base image is the single source for both Docker targets.

### Accepted risk: `image_processing` 1.14.0 (upstream-blocked)

`bundle-audit` reports two **critical** advisories against `image_processing` 1.14.0:

| Advisory | Fixed in | What it needs to be exploited |
|---|---|---|
| GHSA-v99p-m5vm-fqqc — command execution through MiniMagick loader/saver option names | `>= 2.0.1` | user-controlled loader/saver option names with the MiniMagick backend |
| GHSA-jm85-wxjw-3vv5 — code execution through `#apply` operation dispatch | `>= 2.0.3` | user-controlled operation names passed to `ImageProcessing#apply` |

Why this cannot be fixed in this repository:

- `spree_core 6.0.4` declares `image_processing ~> 1.2`, and so does every Spree release through `6.0.7` (the newest at the time of writing). The first patched release of `image_processing` is `2.0.1`/`2.0.3`, so no version satisfies both Spree's requirement and the advisory. Only Spree `main` (unreleased) moves to `~> 2.2`. A lockfile edit to 2.x makes `bundle install` unresolvable and fails CI, so it is not done.
- The app itself never passes user input to `image_processing` operation names or loader/saver options. Image work happens only inside Rails Active Storage image variants with transformation names and arguments that Spree/Active Storage build from fixed, server-side code (for example `config/initializers/vips.rb` and Spree's `ImagesHelper`). That is the precondition both advisories need.
- Residual risk is accepted **until the Spree gemspec allows 2.x**, at which point this entry must be removed and the version upgraded. The upgrade must keep `ruby-vips` declared explicitly, because `image_processing` 2.x no longer depends on it while Rails 8.1's Vips transformer still requires `vips` to be loaded.
- `bundler-audit` is **not** silenced: there is no ignore file, no `--ignore` flag, and no suppression in CI. This is a recorded, reviewed failure with a tracked upstream blocker.

## Secrets in CI

`backend-ci.yml` / `e2e-ci.yml` use obviously-labelled `ci-only-*` values and throwaway local credentials. No workflow references a production secret, and no secret is written into a Docker image or the repository.

## What needs external setup

- Real payment gateway credentials (after legal review), SMTP, object storage, and a production secret manager. None is contacted by default.
