---
name: empire-agent-router
description: "Use for any implementation, debugging or code-review task in the Empire repository. Read repository instructions first, identify the relevant Empire and Spree skills under .agents/skills, and apply only task-relevant guidance. Enforces security, seller isolation, financial correctness, testing evidence and CEO-controlled delivery."
---

# Empire Agent Skill Router

You are working in Empire. Before acting:
1. Read root `AGENTS.md` and the nearest nested `AGENTS.md`. Read project-level `SKILL.md` if present.
2. Inspect the actual repository code, package scripts, lockfiles, CI and documentation. Never infer implementation status from a roadmap.
3. Select and read only the relevant canonical skill(s) from `.agents/skills/`. Their `SKILL.md` files are the source of truth; read their referenced documents when the skill requires it.
4. Root and nearest repository instructions override generic/vendor skills. If they conflict with an explicit CEO decision, stop and report the conflict.
5. Do not load the entire library indiscriminately.

## Empire skill map
- Architecture and repository boundaries: `empire-architecture`, `spree-project`, `spree-customization`.
- Seller ownership / onboarding / permissions: `empire-seller-isolation`, `spree-marketplace`, `spree-auth-permissions`, `spree-security`.
- Money / commissions / payouts / order totals: `empire-financial-integrity`, `spree-order-totals`, `spree-payments`, `spree-marketplace`.
- Data schema / migrations: `empire-safe-migrations`.
- API and models: `spree-api-v3`, `spree-data-model`, and the matching domain skill.
- Catalog, prices, stock, checkout and shipping: `spree-catalog`, `spree-pricing`, `spree-inventory`, `spree-checkout`, `spree-fulfillment`.
- B2B: `spree-b2b`.
- Frontend, dashboard, RTL and locales: `empire-frontend-localization`, `spree-storefront`, `spree-dashboard`, `spree-i18n`.
- Testing and PR delivery: `empire-quality-gates`, `empire-pr-governance`, `spree-testing`.

## Non-negotiable rules
- Spree is pinned to `= 6.0.4`; do not update it without explicit authorization.
- Never edit or fork Spree core.
- Seller data isolation and backend authorization are mandatory.
- Never use floating point for money or mutate financial ledgers silently.
- Tests must actually run; report PASS / FAIL / NOT RUN / BLOCKED.
- Work on isolated branches and open PRs. Never merge to `main` or deploy production without explicit CEO approval.
- A skill describes how to work; it is not an authorization to perform business, security, destructive database, merge or deployment actions.
