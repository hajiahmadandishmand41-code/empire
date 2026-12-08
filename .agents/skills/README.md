# Empire Shared Agent Skills

Canonical source: `.agents/skills/<skill-name>/SKILL.md`.

## Agent compatibility
- Codex: project skills under `.agents/skills/`.
- Claude Code: project compatibility skill under `.claude/skills/empire-agent-router/`.
- GitHub Copilot: project skill under `.github/skills/empire-agent-router/`, plus `.github/copilot-instructions.md`.

Claude Code and Copilot use a router entry which points to the canonical library, avoiding duplicated skill bodies. The router directs agents to load only task-relevant skills. Other tools must support Agent Skills, `AGENTS.md`, or be configured with an adapter. This is not a guarantee that every coding agent in existence automatically discovers repository skills.

## Empire-specific skills
- `empire-architecture`: Use when changing Empire's repository structure, service boundaries, application ownership, integrations or architecture. Enforces the approved monorepo, three independent frontend applications and centralized Rails/Spree modular monolith without unapproved reorganizations.
- `empire-seller-isolation`: Use whenever a change touches sellers, seller users, catalog ownership, orders, stock, RFQ, quotes, commissions, payouts, Seller API or cross-seller data access. Requires backend-enforced ownership, tenant isolation and negative authorization tests.
- `empire-financial-integrity`: Use for payments, refunds, order totals, taxes, fees, discounts, AFN pricing, commissions, seller balances, payouts, transfers, reconciliation or any change affecting money or accounting records.
- `empire-safe-migrations`: Use when adding, changing, backfilling, indexing, renaming or removing database columns, tables, constraints or data. Enforces deployment-compatible, reversible and data-preserving migrations.
- `empire-quality-gates`: Use before declaring an Empire task complete, changing CI, fixing tests, or preparing a PR/release. Enforces real test evidence and PASS, FAIL, NOT RUN, BLOCKED status reporting.
- `empire-pr-governance`: Use for code changes, branches, commits, pull requests, reviews, merges, releases or deployments in Empire. Enforces CEO authority, isolated tasks and evidence-based PR delivery.
- `empire-frontend-localization`: Use for Storefront, Admin Dashboard or Seller Dashboard frontend work, especially Next.js, React, TypeScript, API clients, RTL, Dari/English localization, currency formatting and accessibility.

## Vendored Spree skills
These selected skills are copied from `spree/agent-skills` at the upstream commit recorded in `THIRD_PARTY/NOTICE.md`:
- `spree-project`
- `spree-customization`
- `spree-api-v3`
- `spree-auth-permissions`
- `spree-data-model`
- `spree-catalog`
- `spree-pricing`
- `spree-inventory`
- `spree-checkout`
- `spree-order-totals`
- `spree-payments`
- `spree-marketplace`
- `spree-b2b`
- `spree-fulfillment`
- `spree-dashboard`
- `spree-storefront`
- `spree-i18n`
- `spree-testing`
- `spree-security`

Upstream skills target Spree 6.x. Empire currently pins `= 6.0.4`; inspect local source and docs before applying any example. Never follow an upstream example that conflicts with root or nearest `AGENTS.md`.

## Selection
- Architecture → `empire-architecture`, `spree-project`.
- Sellers/security → `empire-seller-isolation`, `spree-marketplace`, `spree-auth-permissions`, `spree-security`.
- Money/commission/payouts → `empire-financial-integrity`, `spree-order-totals`, `spree-payments`.
- Schema → `empire-safe-migrations`.
- Frontend/i18n → `empire-frontend-localization`, `spree-storefront`, `spree-dashboard`, `spree-i18n`.
- Tests and PRs → `empire-quality-gates`, `empire-pr-governance`, `spree-testing`.

## Governance
Skills do not authorize actions. Root and nearest `AGENTS.md` plus explicit CEO decisions remain authoritative. No merge to `main`, production deployment, Spree version change or destructive data operation without explicit authorization.
