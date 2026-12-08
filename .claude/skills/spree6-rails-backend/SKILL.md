---
name: spree6-rails-backend
description: Use when changing Rails, Ruby, Spree models, services, controllers, routes, migrations, API v3, jobs, or backend tests in Empire.
---

# Spree 6 / Rails backend skill

## Read first
Read `server/AGENTS.md` and relevant Spree 6.0.4 docs/specs in `docs/api/spree-6.0.4/`. Do not rely on Spree 4/5 examples or memory; Spree 6 changed APIs.

## Non-negotiable rules
- Keep `spree = 6.0.4` exact-pinned in both Gemfile and lockfile. No version change without explicit CEO approval.
- Never edit Spree gem source, vendor a modified gem, or fork Spree.
- Implement Empire code in the host Rails app using existing namespaces and patterns.
- Follow `server/AGENTS.md`: run backend commands through the Spree CLI; never run raw `ruby`, `bundle`, `rspec`, `bin/rails`, `rake`, or direct `docker compose`.
- Use real Spree 6 API v3 contracts; do not invent endpoints, model methods, callbacks or deprecated aliases.

## Preferred extension order
1. Native Spree feature/configuration.
2. Events/subscribers for side effects.
3. Workflow hooks for validation/extension.
4. Replace a workflow only when hooks cannot satisfy the requirement.
5. Decorators only as a last resort for structural changes.

## Implementation
- Controllers/routes must use the correct host-app namespaces documented in `server/AGENTS.md`.
- Scope seller operations to the authenticated `current_seller`; never trust a client-supplied seller id.
- Use migrations with safe defaults, indexes, foreign keys and reversible rollback where possible.
- Use transactions for multi-record business state changes.
- Add RSpec coverage for success, invalid input, authorization denial and failure/rollback paths.

## Verify
Run the relevant Spree CLI test command and rely on GitHub Actions for backend evidence when local Ruby/PostgreSQL/Docker are unavailable. Report unavailable tests as NOT RUN or BLOCKED, never PASS.
