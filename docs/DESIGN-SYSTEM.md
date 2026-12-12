# Design system

The storefront, the seller desk and the admin panel are one product, so they
share one visual language. This page is the reference for changing it; the code
it describes lives in `storefront/src/app/globals.css` and
`storefront/src/components/ui/`.

## The idea

Empire prints on paper. The page is a warm off-white sheet, contents are
separated by hairlines rather than boxes, and the typography carries the
hierarchy: a small tracked eyebrow, a large tight headline, then quiet body text.
Navy and jade stay the brand — navy in the footer and primary actions, jade for
accents and rules — but they are ink on paper rather than panels of colour.

Nothing is decorated for its own sake: no drop shadows except a soft lift on
hover, no gradients except one warm wash behind the hero, no icon without a
label.

## Tokens

Declared once in `@theme` (Tailwind 4 — there is no `tailwind.config.*`):

| Token | Value | Used for |
|---|---|---|
| `--color-paper` | `#faf7f1` | the page |
| `--color-paper-deep` | `#f2ede2` | recessed areas, image backings, hover fills |
| `--color-line` | `#e7e0d2` | every hairline border, usually at `/70`–`/90` |
| `--color-ink` | `#121a26` | headings, primary buttons, the utility ribbon |
| `--color-ink-soft` | `#4b5566` | body copy, secondary labels |
| `--shadow-card`, `--shadow-lift` | — | rest state / hover and overlays |

Brand ramps (`navy-*`, `jade-*`, `saffron-*`) are unchanged; they are the inks,
not the paper. `saffron` is reserved for money-adjacent emphasis (offers,
awaiting-review) and `red-*` for refusals.

### Rules

- Text on paper is `text-ink` or `text-ink-soft`. `text-gray-500` against
  `bg-paper` is unreadable and should not appear.
- Separate with `border-line`, not with a background change.
- A card is `rounded-3xl border border-line/90 bg-white shadow-card`; nested
  cards use `tone="quiet"` so lifts never stack.
- Use `tabular`-friendly figures (`num` class) for every amount, count and date.

## Primitives

| Component | Use |
|---|---|
| `ui/card.tsx` | `Card` + `CardHeader` / `CardBody` / `CardFooter`, and `DataRow` for label/value pairs |
| `ui/page-header.tsx` | `PageHeader`: eyebrow, display title, one-sentence purpose, actions, sibling navigation pills |
| `ui/stat.tsx` | `Stat` / `StatGrid` for a single labelled figure — never a chart |
| `ui/button.tsx` | pill actions; `primary` (ink), `accent` (jade), `outline`, `ghost`, `danger`, `onDark` |
| `ui/badge.tsx` | status pills; `tone` comes from the value, so a status reads the same everywhere |
| `ui/states.tsx` | `EmptyState` (designed, not leftover text), `ErrorState`, `InlineNotice` |
| `ui/field.tsx` | `TextInput`, `Select`, `TextArea`, `Checkbox` — label, hint and error are one unit |

Editorial classes, applied directly:

- `.eyebrow` — tracked small caps with a jade rule; the line above a title.
- `.display-title` — tight display type for `<h1>` on a working page.
- `.rule-fade` — a hairline that fades out; mirrors under `[dir="rtl"]`.
- `.surface-warm` — the single permitted gradient, for a card that should read
  "premium" (staff login, checkout summary).

## Layout

- Page shell: `mx-auto w-full max-w-* px-4 py-10 sm:px-6` (panels) or
  `max-w-7xl` (storefront).
- The header is a paper bar with a thin ink ribbon above it; the footer is the
  one deep navy surface. Both are sticky-safe: the header is `bg-paper/90` with
  `backdrop-blur-md` so content never shows through mid-scroll.
- Spacing rhythm: 4 / 6 / 8 / 12 / 16 (`gap-4`, `space-y-8`, `py-10`).

## Writing

Copy is part of the design. A screen says what it is for in one sentence under
the title, an empty state says what will appear there and offers the next step,
and an error says what happened and what to do. Persian copy is written as
Persian prose, not a transliteration of the English string.

## When adding a screen

1. Start from `PageHeader` and one `Card`; resist inventing a new heading shape.
2. Reach for `Stat`, `DataRow`, `Badge`, `EmptyState` before writing markup.
3. Check it at 320 px, at 44 px touch targets, and in both directions (`dir`
   flips nearly everything; `flipRtl` on directional icons).
4. If it needs a new colour, add a token to `@theme` — not a raw hex.
