---
name: empire-safe-migrations
description: "Use when adding, changing, backfilling, indexing, renaming or removing database columns, tables, constraints or data. Enforces deployment-compatible, reversible and data-preserving migrations."
---

# Empire Safe Database Changes

## Default strategy
Preserve existing data and support independently deployed applications/backend. Prefer expand → migrate → contract for changes that cannot be safely deployed atomically.

## Required workflow
1. Inspect schema, migrations, models, API serializers, jobs and consumers.
2. State expected row volume, lock risk, nullability and old/new code compatibility.
3. Expand additively: add nullable or safe-default columns/tables first; avoid blocking rewrites.
4. Deploy code compatible with both old and new representations when phased rollout is needed.
5. Backfill in bounded batches with restartability, progress visibility and idempotency.
6. Validate counts, constraints, orphan rows and data equivalence.
7. Add stricter constraints only after data is clean and all writers comply.
8. Remove old paths only in a later approved migration after no reader/writer uses them.

## Prohibitions
- Never drop, truncate, reset or overwrite production data.
- Never run destructive DB commands without explicit CEO approval.
- Never assume `down` restores deleted data.
- Never change Spree core migrations or gem source.
- Do not add a database default that may rewrite a large table without checking actual PostgreSQL version and behavior.
- Never run migrations against production in an agent task.
- Do not manually edit generated schema snapshots.

## Verification
Test migration from current schema, rollback safety, model/API compatibility, lock and backfill plan, uniqueness/index/FK constraints and data preservation. Use backend CI for Ruby/PostgreSQL/Docker evidence where local tools are unavailable.

Empire's local `server/AGENTS.md` controls exact commands. It forbids direct `rails`, `rake`, `bundle`, `rspec` and raw `docker compose`; use the approved Spree CLI interface. Never run `db:reset` or `spree eject` without asking.

## Report
List migration files, SQL/lock risks, data impact, rollback, rollout order and tests. Unexecuted checks are NOT RUN or BLOCKED.
