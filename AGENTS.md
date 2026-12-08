# Empire — Agent Instructions

Empire is a Spree Commerce 6.0.4 multi-vendor e-commerce platform. This file guides coding agents working on the repository. `server/AGENTS.md` covers Rails/Spree-CLI specifics.

## Repository layout

| Directory | Purpose |
|-----------|---------|
| `server/` | Spree API backend (Rails) + Empire domain. See `server/AGENTS.md`. |
| `storefront/` | Next.js + TypeScript customer storefront and Empire staff pages. |
| `apps/dashboard`, `apps/seller-dashboard` | Spree React admin/seller starters (pnpm per app). |
| `extensions/` | Documentation only (`extensions/README.md`); no forked gems. |
| `docs/` | Product documentation; `docs/api/spree-6.0.4/` vendored OpenAPI specs. |
| `scripts/` | `audit-static.mjs` gate, env bootstrap, CI helpers. |
| `.github/workflows/` | Backend, Frontend, E2E CI. |

## The Spree core must NOT be forked

Spree is an exact-pinned dependency (`= 6.0.4` in **both** `server/Gemfile` and `server/Gemfile.lock`; the static audit checks they agree). Implement Empire features as:

- Migrations in `server/db/migrate/` (`empire_*` / `spree_*`)
- Models/services in `server/app/{models,services}/empire/`
- Controllers in `server/app/controllers/api/v3/{store,seller,admin}/empire/`
- Routes in the host app's `Rails.application.routes.draw` (`server/config/routes.rb`). Empire controllers are host-app `Api::V3::*`, so drawing them inside `Spree::Core::Engine.add_routes` would resolve the wrong `Spree::Api::V3::*` namespace.
- Initializers in `server/config/initializers/` (register payment methods in `after_initialize`, not `to_prepare`)
- Locales in `server/config/locales/` (generated from storefront JSON via `node scripts/audit-static.mjs --write`)
- Storefront pages/components in `storefront/src/`

Do not edit Spree gem source. Prefer native Spree capabilities (sellers, commissions, companies, catalogs, price lists) over duplicating them in Empire tables.

## Environment & toolchain

- Backend runs via Docker Compose / Spree CLI. Ruby, Rails, PostgreSQL are **not** required on the host.
- Frontend: Node.js 20+ and npm. Dashboards: `cd apps/<app>` then `corepack pnpm …` (pnpm 11.13.1 per app; running pnpm from the repo root resolves the wrong version).
- The agent sandbox has **no Ruby/PostgreSQL/Docker**: backend/E2E evidence must come from GitHub Actions. Never report a backend test as passing without CI proof.

Never commit secrets. Use `.env.example`, `npm run env:bootstrap`, and secret managers.

## Adding features

1. Migration: `npx spree generate migration <name>` (in container) or add `server/db/migrate/…`.
2. Model/service/controller under `empire/`; route in `config/routes.rb`.
3. Locale strings: edit `storefront/src/locales/{en,fa-AF}.json`, then `node scripts/audit-static.mjs --write`.
4. Storefront UI under `storefront/src/app/…`.
5. Tests: RSpec (`server/spec/`), Playwright (`storefront/e2e/`), dashboard contract tests.
6. Run `node scripts/audit-static.mjs`; run frontend `npm test`/`npm run build`; push to trigger CI.
7. Update `docs/` and classify the feature (Spree-native / Empire-custom / planned-blocked).

## Mandatory documentation & honesty

Every user-facing capability must be recorded in `docs/` and classified. Do not claim a feature is implemented or tested unless the code exists and a test actually ran. Keep `docs/KNOWN-LIMITATIONS.md` truthful (e.g. bank transfer, disputes, Pashto are not complete). Record execution evidence in `docs/TESTING.md` / the audit report.

## Testing policy

No feature is "complete" without model/migration, validation, access control, API endpoint, UI (where applicable), automated test, and documentation. Tests must actually run — local absence is NOT RUN/BLOCKED, not PASS.


## 19. Mandatory Agent Skills

The repository maintains reusable Agent Skills under `.agents/skills/`. The catalogue and activation policy are documented in `docs/AGENT-SKILLS.md`.

Every coding agent must:
1. Read this root `AGENTS.md` before work; backend agents must also read `server/AGENTS.md`.
2. Load `empire-architecture`, `testing-ci-quality`, and `code-review-pr` for every coding task.
3. Load all domain skills relevant to the files and behavior being changed, including security and financial skills where applicable.
4. Codex and Copilot use canonical `.agents/skills/<skill-name>/SKILL.md` files. Claude Code uses byte-for-byte mirrors under `.claude/skills/<skill-name>/SKILL.md` for mirrored skill bodies; the `empire-agent-router` entry under `.claude/skills/` is a compatibility pointer to the canonical router, not a mirrored skill body. Keep actual mirrored skill bodies synchronized.
5. If the host does not auto-discover repository skills, read the relevant skill files explicitly.
6. Treat skills as supplemental guidance. This file, nested agent instructions, approved product/architecture decisions and explicit CEO permissions take precedence.

Repository skills improve discoverability and consistency but do not technically force unsupported third-party agents to load them. CI, backend authorization, tests and branch protection remain the enforcement mechanisms.

## 20. Supplemental Multi-Agent and Spree Skill Library

The repository also includes a curated skill library under `.agents/skills/`, catalogued in `.agents/skills/README.md`.

- The mandatory baseline skills and applicable domain skills required by section 19 remain in force. The additional Empire and vendored Spree skills supplement them; they do not replace them.
- Use `.agents/skills/empire-agent-router/SKILL.md` to locate relevant additional guidance. Read only applicable supplemental skills and their referenced documents; do not load the entire library indiscriminately.
- Claude Code and GitHub Copilot compatibility entries under `.claude/skills/empire-agent-router/` and `.github/skills/empire-agent-router/` point to the canonical router. Copilot also uses `.github/copilot-instructions.md`. These adapters do not guarantee discovery by unsupported agents; use an adapter where required.
- Vendored Spree skill sources are pinned and licensed as recorded in `.agents/skills/THIRD_PARTY/NOTICE.md` and `.agents/skills/THIRD_PARTY/LICENSE.spree-agent-skills`.
- Repository instructions, nested `AGENTS.md`, the pinned Spree version, approved architecture and explicit CEO decisions override generic or vendor skill examples. No skill authorizes a Spree upgrade, Spree core modification, merge to `main` or production deployment.
