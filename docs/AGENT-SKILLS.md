# Empire agent skills

This repository ships project-scoped Agent Skills in `.agents/skills/`. The same open Agent Skills format is supported by Codex, GitHub Copilot and Claude Code when their current versions support repository skills.

## Skill catalogue

| Skill | Use when |
|---|---|
| `empire-architecture` | Architecture, domain boundaries, app ownership, cross-app changes |
| `spree6-rails-backend` | Rails, Ruby, Spree 6.0.4, API v3, migrations, backend |
| `multi-tenant-security` | Authentication, authorization, seller/company isolation, private data |
| `nextjs-storefront` | Next.js, React, TypeScript, storefront and dashboard UI |
| `b2b-marketplace-workflows` | Seller onboarding, companies, RFQ, quotes, MOQ, wholesale |
| `financial-integrity` | Prices, AFN, orders, commissions, payments, COD, payouts |
| `testing-ci-quality` | Tests, CI, static audits, lint, builds, security checks |
| `code-review-pr` | Diff review, Git, branches, commits, pull requests |
| `afghanistan-localization` | Dari, RTL, English, AFN display, provinces and localization |

## Mandatory usage for coding agents

1. Read root `AGENTS.md` before work. Claude Code also reads root `CLAUDE.md`, which imports it.
2. For every coding task, load `empire-architecture`, `testing-ci-quality` and `code-review-pr`.
3. Load every domain skill relevant to the files or behavior being changed.
4. For a cross-cutting task, load all relevant skills; do not skip security or financial guidance because the task appears to be frontend-only.
5. If the agent host does not auto-discover skills, open the listed `SKILL.md` files explicitly.
6. These skills supplement, and never override, root or nested `AGENTS.md`, product decisions, or explicit CEO approval rules.

## Host-specific discovery

- Codex: canonical files under `.agents/skills/`.
- GitHub Copilot: canonical files under `.agents/skills/` (repository skills supported in this location).
- Claude Code: mirrored files under `.claude/skills/` so project skills are found by its native discovery path. Keep each mirror byte-for-byte synchronized with the canonical `.agents/skills/` file.

## Host-specific discovery

- Codex: canonical files under `.agents/skills/`.
- GitHub Copilot: canonical files under `.agents/skills/`.
- Claude Code: mirrored files under `.claude/skills/` for its native project-skill discovery path. Keep each mirror byte-for-byte synchronized with the canonical `.agents/skills/` file.

## Compatibility and limitations

- Codex discovers repository skills under `.agents/skills/`.
- GitHub Copilot supports project skills in `.agents/skills/` and uses descriptions to select relevant skills.
- Claude Code supports repository skills in `.agents/skills/` in compatible versions; root `CLAUDE.md` imports `AGENTS.md` for persistent project rules.
- No repository file can force every third-party coding agent or every model to load a skill. Unsupported hosts must be configured to read `AGENTS.md` and the relevant skill files explicitly.
- Skills are instructions, not enforcement controls. CI, tests, branch protection and backend authorization remain necessary.
