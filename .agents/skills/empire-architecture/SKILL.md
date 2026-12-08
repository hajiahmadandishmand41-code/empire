---
name: empire-architecture
description: Use for Empire architecture, domain boundaries, repository layout, feature planning, and cross-application changes. Enforces the approved monorepo and modular-monolith design.
---

# Empire Architecture

## Required context
Read root `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/FEATURE-MATRIX.md`, and relevant known-limitations documentation before designing. Inspect current code; documentation can be stale.

## Approved architecture
- One monorepo: `empire`.
- Three independent applications: Storefront, Seller Dashboard and Admin Dashboard.
- One central Rails/Spree API using a Modular Monolith and PostgreSQL.
- Business model: B2B + B2C. Seller onboarding requires application and staff approval.
- Applications may deploy independently; do not infer that a deployment has happened.
- Spree is exact-pinned to `= 6.0.4`; never upgrade without explicit CEO approval and a dedicated task. Never fork or edit gem source.

## Repository layout to verify
The documented physical paths are:
- `server/`: Rails + Spree backend.
- `storefront/`: Next.js customer storefront.
- `apps/dashboard/`: Admin Dashboard.
- `apps/seller-dashboard/`: Seller Dashboard.

These paths describe the current project structure; they are not permission to reorganize it. Verify the actual tree, runtime, API clients, routes, ownership and build/deploy pipelines before changing boundaries.

## Design rules
1. Identify which application owns the UI and which backend module owns each business rule.
2. Keep authorization, validation, state transitions, pricing, stock, seller ownership, order totals, commissions and ledger rules in the backend.
3. Prefer native Spree 6.0.4 capabilities over duplicate Empire tables or workflows.
4. Add abstractions only for demonstrated reuse; avoid premature microservices.
5. Do not move directories or restructure the monorepo merely to match a template.
6. Classify capabilities as Spree-native, Empire-custom, or planned/blocked in documentation.
7. Preserve API contracts and backward compatibility unless the task explicitly changes them.
8. Frontends consume documented APIs; never query the Rails database directly or bypass backend authorization.

## Structural change safeguards
Before a structural change:
1. Read root and nearest `AGENTS.md`, project `SKILL.md` if present, `docs/ARCHITECTURE.md` and relevant source.
2. Map runtime, API clients, routes, build/deploy pipelines and data ownership.
3. Distinguish approved logical architecture from current physical layout.
4. Propose a small migration with compatibility, rollout, rollback and tests.
5. Obtain explicit CEO approval for broad folder moves, app extraction, new backend services, database boundaries or architecture changes.

## Deliverable
State current evidence, target design, assumptions, affected apps/modules/contracts, dependencies, migration/API impact, risks, rollback and acceptance tests. Stop and report if the request conflicts with approved architecture or requires a product decision. Do not label scaffolding or documentation as an implemented capability.
