---
name: empire-pr-governance
description: "Use for code changes, branches, commits, pull requests, reviews, merges, releases or deployments in Empire. Enforces CEO authority, isolated tasks and evidence-based PR delivery."
---

# Empire Branch and Pull Request Governance

## Authority
The CEO owns product scope, business policy and final approval. A coding agent executes only the assigned scope. `@Thinking` requests analysis; it is not itself permission to implement, merge or deploy.

## Workflow
1. Inspect git status, current branch, base commit and uncommitted changes.
2. Read root and nearest `AGENTS.md`.
3. Work on an isolated task branch; never work directly on `main`.
4. Keep each task small and tied to acceptance criteria.
5. Run real tests; report PASS / FAIL / NOT RUN / BLOCKED.
6. Review the full diff and preserve user/other-agent changes.
7. Create descriptive commits and open a PR to the intended base.
8. Describe scope, risks, tests, CI evidence and migration/deploy notes.

## Forbidden without explicit CEO authorization
- commit or push to `main`;
- merge any PR, including squash/rebase/auto-merge;
- deploy production or change production infrastructure;
- change Spree version or architecture;
- perform destructive migrations or modify production data.

Opening a branch and PR is allowed when explicitly requested. An open PR or green CI is not authorization to merge.

## Reporting
Include branch, base, commit, PR URL, merge state and deployment state. Clearly state when merge/deploy were not performed. Never claim a remote action succeeded unless confirmed by the host API.
