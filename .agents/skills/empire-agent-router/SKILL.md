---
name: empire-agent-router
description: "Use for implementation, debugging or code review in Empire. Read project instructions and mandatory baseline skills first, then select only task-relevant supplemental Empire and Spree skills."
---

# Empire Agent Skill Router

You are working in Empire. Before acting:
1. Read root `AGENTS.md` and the nearest nested `AGENTS.md`. For backend work, also read `server/AGENTS.md`. Read the project-level `SKILL.md` if it exists in the checkout.
2. Inspect the actual repository code, package scripts, lockfiles, CI and documentation. Never infer implementation status from a roadmap.
3. Load all mandatory baseline skills required by root `AGENTS.md` for every coding task: `empire-architecture`, `testing-ci-quality` and `code-review-pr` (plus any domain skills that root instructions make mandatory).
4. Then load only the supplemental Empire and vendored Spree skill(s) relevant to the task from `.agents/skills/`. Read referenced documents when the selected skill requires them; do not load the whole library indiscriminately.
5. Root and nearest repository instructions, the pinned dependency versions, approved architecture and explicit CEO decisions override generic/vendor examples. If they conflict, stop and report the conflict.

## Supplemental skill map
- Architecture and repository boundaries: `empire-architecture`, `spree-project`, `spree-customization`.
- Seller ownership / onboarding / permissions: `multi-tenant-security`, `empire-seller-isolation`, `spree-marketplace`, `spree-auth-permissions`, `spree-security`.
- Money / commissions / payouts / order totals: `financial-integrity`, `empire-financial-integrity`, `spree-order-totals`, `spree-payments`, `spree-marketplace`.
- Data schema / migrations: `empire-safe-migrations`.
- API and models: `spree-api-v3`, `spree-data-model`, and the matching domain skill.
- Catalog, prices, stock, checkout and shipping: `spree-catalog`, `spree-pricing`, `spree-inventory`, `spree-checkout`, `spree-fulfillment`.
- B2B: `b2b-marketplace-workflows`, `spree-b2b`.
- Frontend, dashboard, RTL and locales: `nextjs-storefront`, `afghanistan-localization`, `empire-frontend-localization`, `spree-storefront`, `spree-dashboard`, `spree-i18n`.
- Testing and PR delivery: `testing-ci-quality`, `code-review-pr`, `empire-quality-gates`, `empire-pr-governance`, `spree-testing`.

## Non-negotiable rules
- Spree is pinned to `= 6.0.4`; do not update it without explicit authorization.
- Never edit or fork Spree core.
- Seller data isolation and backend authorization are mandatory.
- Never use floating point for money or mutate financial ledgers silently.
- Tests must actually run; report PASS / FAIL / NOT RUN / BLOCKED.
- Work on isolated branches and open PRs. Never merge to `main` or deploy production without explicit CEO approval.
- A skill describes how to work; it is not authorization for business, security, destructive database, merge or deployment actions.
