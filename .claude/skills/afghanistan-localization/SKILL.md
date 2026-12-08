---
name: afghanistan-localization
description: Use for Dari/fa-AF, RTL, English, AFN formatting, Afghan provinces/districts, phone/address formats, date formats, or localization/accessibility changes.
---

# Afghanistan localization skill

## Current documented product scope
- Primary market: Afghanistan.
- Dari locale: `fa-AF` UI (and `fa` content conventions where documented); English also supported.
- AFN formatting and 34 provinces/districts are part of the documented scope.
- RTL for Dari and LTR for English.
- Pashto is currently documented as a draft stub, not a complete supported locale.
- Read current locale files and `docs/LOCALIZATION.md` (or equivalent) before changing behavior.

## Rules
- Follow existing locale JSON structure; do not hardcode user-visible strings in React/Rails templates.
- Preserve locale parity and run `node scripts/audit-static.mjs` after locale edits.
- Test layout direction, mixed Latin/numeric content, forms, validation, tables, dialogs, navigation and mobile widths in RTL and LTR.
- Use locale-aware number and currency formatting; do not concatenate currency symbols or separators manually.
- Do not assume every monetary value is AFN if transaction currency is configurable.
- Do not invent province/district names, phone validation rules, legal requirements or calendar behavior. Use repository data and authoritative sources; flag gaps.
- Do not claim Pashto, Solar Hijri dates, Afghan phone validation or address normalization are complete unless implemented and tested.

## Acceptance
Check translated labels, fallback behavior, pluralization, directionality, accessible reading order, AFN display and all locale/static audits. Document any unsupported locale or format explicitly.
