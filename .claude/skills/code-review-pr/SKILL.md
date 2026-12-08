---
name: code-review-pr
description: Use for code review, diff review, Git branching, commit preparation, pull request creation, change risk analysis, or agent handoff.
---

# Empire code review and PR skill

## Git safety
- Inspect branch, status, uncommitted changes and latest commit before editing.
- Never overwrite or discard user/other-agent changes.
- Work on a dedicated descriptive branch. Never commit/push directly to `main`.
- Keep commits small and focused; never rewrite shared history or force-push without explicit approval.
- Open a PR with purpose, scope, design, risk, tests/evidence, migrations and rollback notes.
- Never merge a PR or deploy to production without explicit CEO approval.

## Review checklist
1. Does the diff match the task and acceptance criteria?
2. Are authorization, seller/company scope and private data handled server-side?
3. Are price, payment, commission, payout and state transitions correct and idempotent?
4. Are Spree core and exact version pin untouched?
5. Are migrations safe and reversible, dependencies necessary, and secrets absent?
6. Are tests meaningful and docs/feature matrix updated?
7. Are accessibility, localization and error/loading states addressed where relevant?
8. Are generated files and lockfiles intentional?

## Findings
Report findings by severity: Critical, High, Medium, Low. Each finding must identify file/line, failure scenario, impact and a concrete remediation. Separate confirmed defects from questions or risks. Do not approve based only on a green CI run.

## Handoff
Provide branch, commit SHA, PR URL, changed paths, test status (PASS/FAIL/NOT RUN/BLOCKED), unresolved risks and explicit merge status. If a PR cannot be created, say BLOCKED rather than implying it exists.
