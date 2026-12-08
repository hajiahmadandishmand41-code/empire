---
name: empire-frontend-localization
description: "Use for Storefront, Admin Dashboard or Seller Dashboard frontend work, especially Next.js, React, TypeScript, API clients, RTL, Dari/English localization, currency formatting and accessibility."
---

# Empire Frontend and Localization

## Repository boundaries
Read the nearest instruction file before coding:
- `storefront/AGENTS.md` for Next.js storefront;
- `apps/dashboard/AGENTS.md` for admin dashboard;
- `apps/seller-dashboard/AGENTS.md` for seller dashboard.

Do not assume apps share framework, package manager, router, API client or capabilities. Follow installed versions and lockfiles. For Next.js, read the installed version's local docs required by `storefront/AGENTS.md` before writing code.

## API and access
- Frontends call their approved Store, Admin or Seller API only.
- No direct DB access, Rails internals, secret key or server-only credential in browser bundles.
- Seller app uses Seller API and authenticated seller scoping; never use Admin API from seller panel.
- Admin app uses Admin API and store-scoped query keys.
- UI visibility is not authorization. Enforce permissions in backend.
- Keep business calculations and permissions in backend.

## Localization
- Inspect actual locale files in the target app. Current project documentation identifies Dari `fa-AF` and English `en` where supported.
- Preserve RTL/LTR behavior, logical CSS properties, keyboard navigation, accessible labels and responsive layout.
- Every visible string must use existing translation system and all shipped locale bundles must be updated.
- Do not advertise Pashto as complete; repository docs identify it as a draft/stub.
- Do not hard-code currency display or assume decimal precision; use project utilities.
- Test long Dari labels, mixed RTL/LTR values, numeric displays, prices and forms.

## Quality
Use existing design system, query/mutation hooks and API conventions. Avoid dependencies or state-management changes without justification. Test API payload mapping, query keys, validation and permission predicates. Use browser tests when genuinely needed.
