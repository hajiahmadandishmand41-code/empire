---
name: empire-quality-gates
description: "Use before declaring an Empire task complete, changing CI, fixing tests, or preparing a PR/release. Enforces real test evidence and PASS, FAIL, NOT RUN, BLOCKED status reporting."
---

# Empire Quality Gates and Evidence

## Test truth
Report every check as:
- PASS: actually executed and succeeded; include command and evidence.
- FAIL: actually executed and failed; include failure and impact.
- NOT RUN: not executed; state why.
- BLOCKED: required/attempted but prevented by a specific environment, permission or service blocker.

## Repository checks
Read root and nearest `AGENTS.md` first. Current root instructions identify:
- Static gate: `node scripts/audit-static.mjs`.
- Storefront: `cd storefront && npm ci && npm test && npm run build` (confirm current scripts first).
- E2E: `npm run test:e2e` (requires Docker development stack).
- Admin and seller dashboards: follow each app's instruction file and package manager; run available typecheck, lint, unit tests and build.
- Backend RSpec, Brakeman and bundle-audit evidence must come from GitHub Actions if the agent environment has no Ruby/PostgreSQL/Docker.

These are discovery pointers, not permission to violate more specific local instructions. Inspect package scripts and lockfiles before running.

## Required process
1. Map acceptance criteria to tests.
2. Run focused tests first.
3. Run relevant static checks, lint, typecheck and build.
4. Run security/authorization tests for access or data changes.
5. Run broad feasible tests and inspect CI.
6. Review complete diff for unrelated changes, secrets, debug code, flaky tests and weakened assertions.

Never delete/skip/weaken tests just to green CI. A build is not a replacement for unit/integration tests. Local inability is not PASS. Do not hide failures or claim CI passed before its actual workflow result exists.

## Completion report
Report requirement coverage, changed files, actual commands, statuses, CI links, residual risk and unverified behavior. Escalate if a critical test is blocked and risk cannot be assessed.
