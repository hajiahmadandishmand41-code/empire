---
name: testing-ci-quality
description: Use for test planning, test execution, CI failures, lint, static audits, builds, security checks, migrations, or reporting implementation status.
---

# Empire testing and quality skill

## Start with repository evidence
Read root `AGENTS.md`, `docs/TESTING.md`, and the relevant app instructions. Inspect package scripts and workflow files before choosing commands.

## Known commands (verify before running)
- Static repository gate: `node scripts/audit-static.mjs`
- Storefront: `cd storefront && npm ci && npm test && npm run build`
- E2E: `npm run test:e2e` only with the required Docker stack running.
- Backend RSpec, Brakeman and bundle-audit run in GitHub Actions. The documented agent sandbox lacks Ruby/PostgreSQL/Docker; re-check the current environment rather than assuming.

## Rules
- Tests must execute against realistic behavior. Do not delete tests, weaken assertions, skip failing examples, silence lint/security checks or replace meaningful integration tests with shallow mocks to obtain green CI.
- Add regression tests for every bug fix.
- For authorization changes, include denial and cross-tenant tests.
- For migrations, verify fresh install, existing-data compatibility, indexes/constraints and rollback strategy.
- For money/order changes, include idempotency, concurrency and reconciliation cases.
- Check all relevant workflows and report the exact run/commit SHA.
- A passing build does not prove runtime, security, financial correctness or production readiness.

## Status vocabulary
- PASS: command/test actually ran and passed; include command and evidence.
- FAIL: ran and failed; include concise error and impact.
- NOT RUN: not attempted; explain why.
- BLOCKED: attempted but environment/access/service prevented execution; identify the blocker.

Never convert NOT RUN/BLOCKED to PASS. Do not state a feature is complete without code, tests, docs and relevant CI evidence.
