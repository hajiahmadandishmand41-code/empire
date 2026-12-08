---
name: nextjs-storefront
description: Use for Next.js storefront, React, TypeScript, customer UI, seller/admin web screens, API integration, accessibility, or frontend build changes.
---

# Empire frontend skill

## Read first
Inspect the relevant app's package.json, lockfile, routing conventions, components, tests and localization patterns. Current documented storefront stack: Next.js 16.4.6, React 19.3, TypeScript and Tailwind 4. Dashboards are separate Vite/React apps; verify each app's own package manager and versions.

## Rules
- Keep Storefront, Seller Dashboard and Admin Dashboard as distinct apps with independent builds/deployments.
- Do not assume root scripts or package manager apply to dashboard apps. Follow root `AGENTS.md` and app-specific instructions.
- Browser code must call the supported relative API paths. Respect the server-side rewrites in `storefront/next.config.ts`; never expose internal API hosts or secret keys to the browser.
- Never put admin or seller secret API keys in NEXT_PUBLIC variables, client bundles, source maps or logs.
- Backend remains the authority for permissions, price, stock, seller ownership and order state. UI checks are for usability only.
- Keep TypeScript strict; avoid `any`, unsafe casts and duplicate API contract types when generated/spec-backed types exist.
- Preserve responsive behavior, keyboard access, semantic HTML, accessible labels/focus, loading/empty/error states and safe error messages.
- Use existing design tokens/components and avoid introducing dependencies without a concrete need.

## Localization
Support Dari `fa-AF` and English with correct RTL/LTR behavior. Do not hardcode user-facing text; follow locale JSON conventions and run the static audit after locale changes. Pashto is documented as a draft stub, not a supported complete locale.

## Verification
Run the app's actual test, typecheck/lint and build scripts after inspecting package.json. Record exact commands and outcomes.
