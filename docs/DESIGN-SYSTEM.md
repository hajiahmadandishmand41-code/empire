# Empire storefront design system

This guide covers the Next.js storefront and the Empire desks that use its components. The independent Vite dashboards keep their own design systems. The sources of truth are `storefront/src/app/globals.css`, `src/components/ui/` and `src/components/home/hero.module.css` in the storefront app.

## Identity and typography

The mark combines a crown and a folded parcel. Use `layout/brand.tsx` for both light and dark backgrounds. The wordmark reads **Empire** in either direction. The artwork for the homepage takes its colours from Afghan rugs, glazed ceramics, brass and dried fruit. Keep campaign text live, not baked into the photo.

Manrope and Vazirmatn are self-hosted variable fonts. Retain the fallback chain for mixed Latin/Dari lines. Use `.shop-title` for shopping page titles and `.display-title` and `.eyebrow` on working pages such as account and staff screens. Do not tighten or space out joined Arabic letters. Use `bdi`, `dir="ltr"` or `.num` for prices, phone numbers, quantities, SKUs and order references embedded in RTL text.

## Tailwind tokens

| Token | Value | Purpose |
|---|---|---|
| `paper` / `paper-deep` | `#fff` / `#f4f6f6` | Background and recessed search or image areas |
| `line` | `#e4e8e7` | Lightweight separators and card edges |
| `ink` / `ink-soft` | `#192525` / `#52605f` | Headings and supporting text |
| `jade-700` | `#006d59` | Primary actions, active selections and prices |
| `jade-900` / `jade-950` | `#03453b` / `#062f2a` | Utility ribbon, trade calls to action and footer |
| `sale` / `copper` | `#cc3e28` / `#985124` | Offer labels and warm editorial accents |

Use the navy and saffron ramps for secondary/status treatments. Pair colour with meaningful text or an icon, especially for unavailable items and errors. Keep cards quiet: a `rounded-2xl` surface, a hairline and at most a subtle lift. Reserve strong shadows for menus and dialogs.

## Layout

- `.shop-shell` aligns the header, content and footer. Below 640 px the margins are 1 rem. From 640 px use 92% of the viewport, capped at 86 rem. Prefer logical inline utilities such as `ps-`, `me-`, `start-` and `text-end`.
- The utility strip scrolls away. Search and navigation stay in the sticky header. Below 1024 px provide the menu sheet and a bottom navigation bar with safe-area padding. On product pages below 768 px, `.product-actions` replaces that bar with a cart link, quantity and add action. Do not duplicate form controls for different viewports.
- `ProductGrid` uses two columns on phones, three at `md` and four at `xl`. Cards also respond to **their own** container so prices and buttons fit beside a filter panel. `ProductSection` uses native horizontal scrolling, snap points and direction-aware arrows.
- `Hero` uses high-priority WebP artwork and one translated heading. Manual arrows, dots and horizontal swipes change slides. Do not autoplay. Only unlettered campaign art may mirror for English; do not flip or stretch merchant photos. `ShopCover` is the smaller treatment for collection and trade pages.
- The catalogue URL is the applied filter state. Desktop refinements can apply immediately. Keep mobile edits inside the sheet until submission. Preserve the original search, seller, sort and repeated option values on unrelated changes.

## Reusable components

| Component | Use |
|---|---|
| `ui/card`, `ui/page-header`, `ui/stat`, `ui/badge` | Working screens, labelled values, status and navigation |
| `ui/button` | `Button` for actions, `ButtonLink` for navigation; provide a busy label for long operations |
| `ui/field` | `TextInput`, `Select`, `TextArea`, `Checkbox`; keep labels, hints and errors connected |
| `ui/sheet`, `ui/tabs` | Native modal focus containment, Escape and focus return; keyboard-selectable tab panels |
| `ui/states`, `ui/skeleton`, `error-notice` | Distinguish loading, an empty selection, a missing record and an unreachable service |
| `product-card`, `product/gallery`, `product/save-button` | Matching photography, quick add for single choices, variant-specific saves and a full-size gallery |
| `ui/price`, `checkout/summary` | Localized prices and Store totals. A missing delivery quote is not free shipping. |

## Review checklist

1. Check the page at 320 px, at tablet and desktop breakpoints, and in both reading directions. Use the shared 44 px control height for primary touch actions. Allow long names and amounts to wrap.
2. Navigate by keyboard from the skip link. Check focus rings, modal return, arrow keys, status announcements, and visibility above the mobile bar. Respect reduced motion.
3. Set `sizes` on responsive images. Reserve space while loading. Keep above-the-fold imagery eager and defer later shelves. Show a neutral fallback for missing media, not a different product.
4. Only display trusted Store values for stock, prices, seller details, shipping and totals. A saved price is a snapshot. Keep preview records out of the connected store.
5. Write both locale messages. Run the [frontend checks](TESTING.md#frontend-storefront) and verify the real API journey separately.
