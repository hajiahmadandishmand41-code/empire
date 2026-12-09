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
- **What Brakeman does and does not prove about Ruby.** Brakeman's `Ruby2Shell` check (CVE-2026-132825, plus the six Regexp/String advisories of 2026-11-18) reads the `.ruby-version` **file** — `Brakeman::Scanner#process_config` parses it and stores the result as `tracker.config.ruby_version` — and never reads the `RUBY_VERSION` constant of the interpreter executing the scan. A green Brakeman run therefore certifies that `.ruby-version` names a patched release; it does **not** certify that the job actually booted that release.
- The live interpreter is proven by a separate, independent CI step, *Enforce the patched Ruby runtime*. It reads `RUBY_VERSION` and fails the job unless it equals `server/.ruby-version` **and** is `>= 4.0.10`. That step, not Brakeman, is the runtime evidence, and it must stay mandatory. All seven flaws are fixed in Ruby `4.0.10`, the pinned runtime everywhere (`.ruby-version`, `server/Dockerfile`, `backend-ci.yml`, `Gemfile.lock`).

### Ruby upgrade of 2026-12 (4.0.9 → 4.0.10)

`4.0.9` was vulnerable to CVE-2026-132825 / GHSA-34m4-m9fh-gqp5 and six sibling Regexp/String flaws (heap and integer overflows, double free, out-of-bounds reads; some are RCE-capable per the [Ruby advisory](https://www.ruby-lang.org/en/news/2026/11/18/multiple-vulnerabilities-in-regexp-and-string/)). The runtime is now `4.0.10` in development, CI and production, and the `ruby:4.0.10-slim` base image is the single source for both Docker targets.

### ACCEPTED (2026-12-08) — documented, expiring exception: `image_processing` 1.14.0

`bundle-audit` reports two **critical** advisories against `image_processing` 1.14.0. No change in this repository can close them without leaving Spree's dependency range, so on 2026-12-08 this was recorded as an **explicit, expiring risk acceptance** rather than a silent suppression: see `.bundler-audit.yml` and the enforcement section below. The advisories remain in the SBOM and remain visible in this document.

| Advisory | Severity | Fixed in | Precondition |
|---|---|---|---|
| GHSA-v99p-m5vm-fqqc — command execution through MiniMagick loader/saver option names | Critical (CVSS 9.8) | `>= 2.0.1` | attacker-chosen loader/saver option **names** reaching `#loader`/`#saver` **on MiniMagick**. The advisory states `ImageProcessing::Vips` is not affected. |
| GHSA-jm85-wxjw-3vv5 — code execution through `#apply` operation dispatch | Critical (CVSS 9.8) | `>= 2.0.3` | attacker-chosen operation **names** reaching `#apply`. Affects **Vips and MiniMagick alike**, so the processor choice alone does not cover this one. |

#### Why it cannot be fixed here — two separate constraints, not one

An earlier revision of this document implied Spree was the only obstacle. It is not. There are **two independent `~> 1.2` requirements**, and the second one survives even if the first is ever lifted.

**Constraint 1 — the Empire Gemfile asks for it directly.** `server/Gemfile:30` declares:

```ruby
gem 'image_processing', '~> 1.2'
```

That line is Empire's own, not inherited from Spree. Changing it is a one-line edit — but on its own it changes nothing, because of constraint 2.

**Constraint 2 — the resolved Spree gem also requires it.** `spree_core 6.0.4` (the `spree` meta-gem at `server/Gemfile:14`, pinned by `spree_version = '6.0.4'`) carries `image_processing ~> 1.2` in its gemspec. Bundler intersects every requirement for a gem, so the effective range is the intersection:

```
Empire Gemfile   : ~> 1.2   →  >= 1.2, < 2.0
spree_core 6.0.4 : ~> 1.2   →  >= 1.2, < 2.0
intersection     : ~> 1.2   →  the 2.x line cannot be selected at all
```

The first patched releases are `2.0.1` (GHSA-v99p) and `2.0.3` (GHSA-jm85). Both sit outside the intersection, so **no resolvable version is both installable and patched**. Editing `Gemfile.lock` alone cannot help either: Bundler re-resolves from the declared requirements and raises, so a frozen `bundle install` fails the build.

**Therefore, if Spree ever widens its range, the work is not finished.** Three things would each still need checking separately:

1. **Empire's own line must move too.** Widening only Spree's gemspec leaves `server/Gemfile:30` still pinning `~> 1.2`, and the intersection stays 1.x.
2. **`ruby-vips` must stay declared explicitly.** `image_processing` 1.x depends on both `mini_magick` and `ruby-vips`; the 2.x line changes that dependency set. Rails 8.1's Vips transformer still requires `vips` to be loadable, so the upgrade is only safe if `ruby-vips` is an explicit dependency rather than an inherited one.
3. **The whole lockfile must be re-resolved and re-tested.** The upgrade touches `mini_magick`, `ruby-vips`, image_processing's own API, and the transformer contract; every media path in `docs/SECURITY.md` and in `server/spec/` would need to be re-run, not just `bundle-audit`.

**What this document does not claim.** It makes no statement about which future Spree release will widen the range. No released Spree does today. Nothing here should be read as a prediction about 6.1, 7.x, or an unreleased branch.

Repository limits for this phase: Spree stays at exactly `6.0.4`, Spree's gems are not forked or patched in-tree, and Rails and Ruby are not upgraded. Under those limits the dependency cannot move.

`bundler-audit` is **not** silenced by anything invisible. There is no
`--ignore` flag on any command line and no `continue-on-error`: the only
suppression is `.bundler-audit.yml`, which names exactly these two ids, carries
an owner and a review date, and is rejected by `scripts/audit-exceptions.mjs`
the moment either is missing. Any other finding fails the job visibly.

#### What was actually traced (not assumed)

The whole analysis rests on one question: can a client choose an operation name, or a loader/saver option name, that reaches `ImageProcessing::Builder`? Both advisories need that precondition. Every path that reaches the gem was traced from HTTP input to the processing call:

| Path | Where | Input | Verdict |
|---|---|---|---|
| Media sizes returned by the Store/Admin/Seller API | `spree/api/app/serializers/spree/api/v3/media_serializer.rb:96`, `.../admin/media_serializer.rb:48` → `source.variant(variant_name)` | `variant_name` comes from `Spree::Config.product_image_variant_sizes` and the literal `:embed`, never from params | not reachable |
| Rich-text image helper | `spree/core/app/helpers/spree/images_helper.rb:12/25/29` | symbol from the view, or a width/height the view passes; not a request value | not reachable |
| Google data feed | `spree/core/app/presenters/spree/data_feeds/google_presenter.rb:119` | literal `:xlarge` | not reachable |
| File upload | `POST /api/v3/admin/files` → `Spree::FileUpload` | filename, content type, byte size, checksum, visibility, file only. Marcel sniffs the bytes and content types are allowlisted; no processing field exists | not reachable |
| Media writes | `MediaRequestSchema` | `alt`, `position`, `media_type`, `external_video_url`, `poster_signed_id`, `focal_point_x`, `focal_point_y` | not reachable |
| Representation URLs — all **three** routes `/rails/active_storage/representations/{redirect/,proxy/,}:signed_blob_id/:variation_key` | `variation_key` is verified by `ActiveStorage.verifier` with `purpose: :variation`. A key this app did not sign — including a genuine key whose payload was altered while keeping its signature — raises `InvalidSignature` and the controller answers `404` **before** `.processed` is called | not reachable |
| Empire host code | `server/app`, `server/config/routes.rb` | no media controller, no route, and no permitted-attribute override exists | not reachable |

Two facts the evidence adds:

- The resolved processor is **libvips**. `config/application.rb` calls `config.load_defaults 8.1`; Rails' 7.0 defaults set `active_storage.variant_processor = :vips`, and `ActiveStorage::Transformers::Vips` is the transformer that reaches `#apply`. That closes GHSA-v99p entirely on this deployment, whose loader/saver path is MiniMagick-only. It closes GHSA-jm85 only through the "no client-chosen operation names" argument above, because `#apply` dispatch is processor-independent.
- Active Storage removes `:format` before handing transformations to the transformer, and every remaining key/value Spree declares is a literal or a configured integer (`format: "webp"`, `resize_to_fill: [w, h]` from `Spree::Config`, `saver: Spree::Media::WEBP_SAVER_OPTIONS`, a frozen constant).

`server/spec/models/spree/image_processing_exposure_spec.rb` asserts each of these links, including a real derivative generated through a signed representation URL and a `404` for a forged one. If Spree or this app ever exposes a transformation name or option to a client, that spec fails rather than the analysis going stale.

#### Limits of this conclusion

- It holds for **this** application's routes and for Spree 6.0.4's media API. Any future host-app code that calls `variant`, `#apply`, `#loader` or `#saver` with request data re-opens it immediately.
- It is a reasoned source trace plus automated assertions, not a penetration test. No external security review has been performed on the media pipeline.
- Availability is unaffected, but integrity of image rendering depends on libvips' decoders. Rails disables libvips' unfuzzed loaders and savers at boot (`Vips.block_untrusted(true)`, `server` has libvips in both the dev and production images), which is a separate control from these two advisories.
- If a future Spree release widens the range, upgrading is the only fix; there is no host-app mitigation that removes the code from the process.

#### Options for the CEO

| Option | Effect | Limit |
|---|---|---|
| **CHOSEN 2026-12-08 — documented, expiring exception** (`.bundler-audit.yml`) | `bundle-audit` is green; the acceptance is written down with owner, evidence and review date, and CI fails if the review date passes | Two Criticals stay in the SBOM. A *new* advisory on the same gem turns CI red again, because only these two GHSA ids are named |
| Hold at Spree `6.0.4` + `image_processing` 1.14.0, keep the audit failure visible | Nothing suppressed | Audit stays red on every commit, which trains reviewers to ignore the step |
| Upgrade when Spree widens `image_processing` to `~> 2.2` | Closes both advisories outright | Not available in any released Spree (6.0.4 → 6.0.7 all pin `~> 1.2`, verified against each gemspec); the upgrade must keep `ruby-vips` declared explicitly, because `image_processing` 2.x no longer depends on it while Rails 8.1's Vips transformer still requires `vips` |
| Add a host-app guard around image processing | None available at this layer | The vulnerable code is inside the gem's own dispatch; only Spree's range or a gem bump removes it |
| Fork/patch `spree_core` in-tree, or vendor a patched `image_processing` | Would close it locally | Forbidden by repository policy / creates a security-sensitive fork to maintain |

#### How the chosen exception is enforced

`.bundler-audit.yml` holds the acceptance and is passed to the scanner with an
explicit `--config`, so it can never be picked up from some other directory.
`scripts/audit-exceptions.mjs` runs **before** the scan and reconciles the two
halves of that file: the flat `ignore:` list bundler-audit understands, and the
`exceptions:` records a human reads. It fails the CI step when an entry is
missing a `justification` or an `owner`, when the `review_by` date has passed,
when an id is justified but absent from `ignore:` (so the scan would ignore
nothing and quietly stay red), or when an id sits in `ignore:` with no reviewed
entry (so nobody could name who accepted it). So the exception cannot outlive
its review, and it cannot be added by editing a CI command line where nobody
looks.

The residual risk is deliberately narrow: only `GHSA-jm85-wxjw-3vv5` and
`GHSA-v99p-m5vm-fqqc` are named. Any different advisory against
`image_processing`, or any advisory against any other gem, still fails the job.

**Review date: 2027-03-08**, or immediately when a Spree release declares
`image_processing ~> 2`. Re-review also if any host-app code starts passing
request data to `variant`, `#apply`, `#loader` or `#saver`, or if the variant
processor is switched to MiniMagick.

## Secrets in CI

`backend-ci.yml` / `e2e-ci.yml` use obviously-labelled `ci-only-*` values and throwaway local credentials. No workflow references a production secret, and no secret is written into a Docker image or the repository.

## What needs external setup

- Real payment gateway credentials (after legal review), SMTP, object storage, and a production secret manager. None is contacted by default.


## Neon PostgreSQL and Render credential boundary

- The central Rails Backend is the **only** application allowed to connect to Neon. Storefront, Admin Dashboard and Seller Dashboard use the Backend API; they never receive a database URL.
- The Render runtime `DATABASE_URL` uses the least-privilege `empire_app` role. It must not own the application schema, have DDL privileges, or be a database owner/superuser. Grant only the table DML and sequence privileges the app needs.
- Schema changes use the separate `empire_migrator` role. Its direct connection URL is stored as GitHub Actions environment secret `NEON_MIGRATION_DATABASE_URL` in the protected `empire-production` environment. It is not stored in Render and is not passed to the long-running Rails process.
- The GitHub Actions environment must have required reviewers. The production migration workflow is manually dispatched from `main`; it builds the pinned Backend Docker image and runs migrations in an isolated runner.
- Both URLs must use TLS (`sslmode=require`). Start with direct/unpooled URLs; enable Neon pooled connections only after testing PgBouncer transaction-pooling compatibility with Rails/Active Record and the Solid Queue, Solid Cache and Solid Cable adapters.
- Do not put either URL in Git, PR descriptions, CI annotations, build arguments, or logs. Vercel frontend projects must not receive DB credentials. The native Vercel Marketplace integration is used for provisioning only; its environment variables are not a substitute for placing the runtime URL in Render.
- No Neon credentials have been created or stored as part of this change. The roles and connection strings remain setup tasks after native Marketplace provisioning.
