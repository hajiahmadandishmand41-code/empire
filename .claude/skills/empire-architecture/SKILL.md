---
name: empire-architecture
description: Use for any Empire architecture, domain-boundary, repository-layout, feature-planning, or cross-app change. Enforces the approved monorepo and modular-monolith design.
---

# Empire architecture skill

## Required context
Read root `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/FEATURE-MATRIX.md`, and relevant known-limitations docs before designing. Inspect current code; docs can be stale.

## Approved architecture
- One monorepo; independent Storefront, Seller Dashboard and Admin Dashboard applications.
- One central Rails/Spree API using a Modular Monolith and PostgreSQL.
- B2B + B2C. Seller onboarding requires application and staff approval.
- Apps may deploy independently; do not infer that a deploy has happened.
- Spree is official, exact-pinned `= 6.0.4`; never upgrade without explicit approval and a dedicated task. Never fork or edit gem source.

## Design rules
1. Identify which app owns the UI and which backend module owns business rules.
2. Keep authorization, validation, state transitions and financial rules in the backend.
3. Prefer native Spree 6.0.4 capabilities over duplicate Empire tables or workflows.
4. Add abstractions only for demonstrated reuse; avoid premature microservices.
5. Do not move directories or restructure the monorepo just to match a template.
6. Classify each capability as Spree-native, Empire-custom, or planned/blocked in docs.
7. Preserve API contracts and backwards compatibility unless the task explicitly changes them.

## Deliverable
Before implementation, state affected modules, dependencies, migration/API impact, risks and acceptance tests. Stop and ask if the requested change conflicts with approved architecture or requires a product decision.
