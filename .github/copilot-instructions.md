# Empire — GitHub Copilot repository instructions

Before any task, read the root `AGENTS.md`. For Rails/Spree work, also read `server/AGENTS.md`.

## Required skills
Use repository skills from `.agents/skills/`. For every coding task, load:
- `empire-architecture`
- `testing-ci-quality`
- `code-review-pr`

Also load the domain-specific skills that apply:
- `spree6-rails-backend`
- `multi-tenant-security`
- `nextjs-storefront`
- `b2b-marketplace-workflows`
- `financial-integrity`
- `afghanistan-localization`

If skills are not automatically selected, read their `SKILL.md` files directly. Skills are supplemental to, not a replacement for, `AGENTS.md`.

## Hard constraints
- Do not change the pinned Spree version or edit/fork Spree core.
- Enforce seller/company authorization in the backend.
- Do not commit directly to `main`, merge PRs or deploy production without explicit CEO approval.
- Run real tests and report PASS, FAIL, NOT RUN or BLOCKED honestly.
- Never expose secrets or private customer/seller data.

## Supplemental Spree 6 reference library
For task-relevant Spree-specific implementation details, consult `.agents/skills/empire-agent-router/SKILL.md` and the referenced canonical skills under `.agents/skills/`. Keep the required Empire skills above loaded for every coding task. The router is supplemental; root `AGENTS.md`, the nearest nested `AGENTS.md`, the pinned Spree version and explicit CEO decisions remain authoritative.
