---
name: empire-architecture
description: "Use when changing Empire's repository structure, service boundaries, application ownership, integrations or architecture. Enforces the approved monorepo, three independent frontend applications and centralized Rails/Spree modular monolith without unapproved reorganizations."
---

# Empire Architecture

## Approved logical architecture
- One Monorepo: `empire`.
- Three independent applications: Storefront, Seller Dashboard, Admin Dashboard.
- One central Backend based on Rails + Spree, organized as a Modular Monolith.
- Applications may be deployed independently; the backend remains the central source of business rules and data integrity.
- Business model: B2C + B2B.
- Sellers apply and become active only after administrative approval.

## Inspect repository reality before changing structure
Current repository paths documented in root instructions:
- `server/`: Rails + Spree backend.
- `storefront/`: Next.js customer storefront.
- `apps/dashboard/`: Spree React admin dashboard.
- `apps/seller-dashboard/`: Spree React seller panel.

These are physical paths, not permission to reorganize. Before a structural change:
1. Read root and nearest `AGENTS.md`, project `SKILL.md` if available, `docs/ARCHITECTURE.md`, and relevant source.
2. Map runtime, API clients, routes, build/deploy pipelines and ownership.
3. Distinguish approved logical architecture from current physical layout.
4. Propose a small migration with compatibility, rollout, rollback and tests.
5. Obtain explicit CEO approval for broad folder moves, app extraction, new backend services, database boundaries or architecture changes.

## Backend boundary
- Enforce business invariants, authorization, pricing, stock, seller ownership, order totals, commissions and ledger logic in the backend.
- Frontends consume documented APIs; never query Rails database directly or bypass APIs.
- Prefer Spree-native features where appropriate; add Empire-specific behavior through host-app extension points.
- Do not create one backend per frontend or couple frontend apps to each other's internals.

## Hard constraints
- Current Spree dependency is exactly `= 6.0.4`; do not change it without explicit authorization.
- Never edit or fork Spree gem source.
- Local root and nearest `AGENTS.md` instructions override generic upstream examples. In particular, `server/AGENTS.md` controls backend command execution.
- Never merge to `main` or deploy production without explicit CEO approval.
- Security, seller data isolation and financial correctness outrank speed.

## Architecture report
State current evidence, target design, assumptions, affected apps/modules/contracts, migration/rollback, security/financial impact, test plan and CEO decisions required. Do not label scaffolding or documentation as an implemented capability.
