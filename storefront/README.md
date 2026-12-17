# Empire Storefront

Afghanistan-first marketplace built with the Next.js App Router, React, strict TypeScript and Tailwind 4. The consumer shop and Empire's `/seller` and `/admin` desks are here. The Spree dashboards in `../apps/` are separate applications.

## Preview the shop

Use Node 22 and npm. From this directory:

```sh
npm ci
npm run dev -- --hostname 0.0.0.0 --port 3001
```

With **no** `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY`, `next dev` shows a labelled, bilingual sample catalogue. Try `/products/shoe` for size selection, `/products/bowl` for pack quantities, `/offers`, `/wholesale`, `/vendors` and `/collections/crafts`. Switch between Dari and English in the utility bar. Press `/` to search or use the category menu.

The sample cart and favourites have their own browser storage keys. Checkout is a **read-only review**. The preview does not sign in users, submit applications, send quotes, accept discount codes or place orders. The sample catalogue is not a fallback on API errors, a Rails seed or a production mode. See `src/lib/store-mode.ts`.

## Connect Spree 6.0.4

For the seeded full stack use [the repository quick start](../README.md#quick-start-development-requires-docker). To run this app separately, configure the following in the environment before `next dev` / `next build`. Restart after changing them. Keep local files such as `.env.local` out of Git.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY` | Store API **publishable** key. Never use an admin, seller or secret key. |
| `API_INTERNAL_URL` | Server-only Rails origin, default `http://127.0.0.1:3000`. Supply at build and runtime. Browser traffic stays on `/api/*` and `/rails/*`. |
| `NEXT_PUBLIC_SITE_URL` | Public shop origin for canonical links, structured data and sitemap. Set before the production build. |
| `STOREFRONT_IMAGE_HOSTS` | Optional comma-separated HTTPS CDN hostnames for the Next image optimizer. Local campaign art lives under `public/shop/`. |
| `EMPIRE_OFFERS_COLLECTION`, `EMPIRE_WHOLESALE_COLLECTION` | Public collection permalinks for the curated landing pages. Defaults: `offers`, `wholesale`. |
| `STOREFRONT_SUPPORT_PHONE`, `STOREFRONT_SUPPORT_EMAIL` | Optional **public** support contacts (`+93` and nine digits for phone). Invalid or missing values are not advertised. |
| `STOREFRONT_ADDRESS_FA`, `STOREFRONT_ADDRESS_EN`, `STOREFRONT_HOURS_FA`, `STOREFRONT_HOURS_EN` | Optional public contact text per language. Omitted when unset. |

The homepage checks the first 12 published collections for `crafts`, `digital` and `harvest`. Publish a matching non-empty collection only if the campaign copy and artwork fit its products. Otherwise a general shop banner links to `/products`. Category and product photos in a connected store come from its own catalogue. The offer rail uses actual compare-at prices. Collection, offers and wholesale listings respect the collection order set in Spree, including manual placements. No static deals, review counts or sales figures are substituted for missing data.

## Development checks

```sh
npm test                          # ESLint and tsc --noEmit
npm run build                     # standalone production build
npx playwright install chromium    # once, if needed
npm run test:preview              # isolated keyless browser tests
npm run test:e2e                  # separate: requires the running seeded Docker stack
```

The preview tests use an existing keyless dev server on port 3001 or start one. Supply `PREVIEW_BASE_URL` to test another keyless instance. Do not point this suite at a configured store. If a supported Chromium is already installed, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` overrides the preview executable.

Dari (`fa-AF`, RTL) is the default; English is LTR. Pashto is not offered. Edit `src/locales/{fa-AF,en}.json` together, then run `node scripts/audit-static.mjs --write` **from the repository root** to sync Rails messages. See the [design system](../docs/DESIGN-SYSTEM.md), [testing guide](../docs/TESTING.md) and [deployment notes](../docs/DEPLOYMENT.md).
