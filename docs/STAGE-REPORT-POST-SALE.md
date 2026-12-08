# Stage report — buyer returns & claims + F-01 security fixes

**Branch** `arena/c56b4537-empire` · **PR** #21 · **Merged with `main`** (`7d1ca53`, no conflicts)
**Base** `2466b08` (`main`) · **Spree** `= 6.0.4` throughout, core untouched
**Head** `ac152ea` — the last commit that changes anything but docs; every gate below is green there
**Status** awaiting CEO approval — no merge, no deploy

---

## 1. What was wrong, per the audit

`docs/AUDIT-2026-11-16.md` and `docs/FEATURE-MATRIX.md` recorded:

| Item | Audit said | Reality in Spree 6.0.4 |
| --- | --- | --- |
| Claims / disputes | "Not implemented (no `empire_disputes` table)" | **Fully implemented in core**: `Spree::Claim`, open → approved → resolved/denied/canceled, resolutions refund/replacement/both, workflows, Store API, Admin + Seller dashboards |
| Returns | Not tracked as a gap | Also fully implemented in core |
| Buyer storefront | — | **The only real gap** |

So the correct action was *not* to build a disputes subsystem. It was to stop
duplicating a native feature and connect the storefront to it.

### The precise technical gap

`POST /api/v3/store/orders/{id}/returns` requires `fulfillment_item_id` (`fi_…`).
The Store API's fulfillment serializer publishes only a line-item manifest
(`item_id` = `li_…`), and `FulfillmentItemSerializer` is admin-only. **A buyer
could not address the unit they wanted to send back.** The reason vocabularies
were likewise admin/seller-only. Those two reads are the entire missing seam.

---

## 2. What was built

### Backend — two read-only endpoints (no writes)

| Endpoint | Returns |
| --- | --- |
| `GET /api/v3/store/empire/orders/:order_id/fulfillment_items` | `{data:[{id,line_item_id,variant_id,fulfillment_id,name,options_text,quantity,returnable_quantity}], meta:{order_id,currency}}` |
| `GET /api/v3/store/empire/post_sale_reasons` | `{data:{returns:[{id,name}],claims:[{id,name}]}}` |

Files: `server/app/controllers/api/v3/store/empire/{order_fulfillment_items,post_sale_reasons}_controller.rb`,
`server/config/routes.rb`.

### Security design

- The order is resolved through `Storefront::AccessPolicy#scope` — **not** a
  per-record `readable?`. `readable?` ORs ownership with the guest token, so a
  signed-in caller holding a leaked token could read that order. `scope` keeps
  the branches exclusive, matching core's own controllers.
- `require_authentication!` (inherited) guarantees a customer JWT.
- `returnable_quantity` mirrors `Returns::ReturnableQuantity`: returns **and**
  exchanges both count, canceled requests release, received units excluded.
- Reasons are scoped to `current_store` and `.active`.
- A spec asserts **no Empire write route exists** for returns/claims.

### Storefront

- `storefront/src/components/account/post-sale-panel.tsx` — two-tab panel
  (return / claim) on completed orders, native status vocabulary rendered
  verbatim, quantity clamped to `returnable_quantity`, reason select, memo.
- `storefront/src/lib/api.ts` — types + 6 client helpers.
- Locales at parity: **605 keys** in both `en.json` and `fa-AF.json`, Dari
  reviewed for script/placeholder rules.
- `server/config/locales/{en,fa-AF}.yml` regenerated via `audit-static.mjs --write`.

### Staff surfaces — deliberately unchanged

Verified in the 6.0.4 source, not assumed:

- Admin: `/$storeId/returns`, `/claims`, `/exchanges` tables and order-detail
  post-sale cards.
- Seller: `pages/order.tsx` mounts `ClaimsCard` / `ExchangesCard`.

Building Empire consoles for these would have been a second implementation of
a feature that already ships.

---

## 3. Test results — all executed, none inferred

| Gate | Status | Evidence |
| --- | --- | --- |
| RuboCop (44 files) | **PASS** | Backend CI step *RuboCop* |
| Every migration applies | **PASS** | step *Create database and run every migration* |
| `schema.rb` matches dump | **PASS** | step *schema.rb must match the migrations* |
| Seeds + idempotence | **PASS** | steps *Seed reference and demo data*, *Verify seed idempotence* |
| RSpec | **PASS — 67 examples, 0 failures** | step *RSpec* + `RSpec tally` annotation (67 after merging `main`, which added its media specs) |
| └ new `post_sale_spec.rb` | 13 examples, all passing | included in the 67 |
| Brakeman | **PASS** | step *Brakeman (warnings fail the job)* |
| Bundle Audit | **PASS — documented, expiring exception** | step *Bundle Audit* green; the step before it (*Verify the audit exceptions are justified and unexpired*) proves the acceptance is justified and unexpired before the scan runs |
| Storefront `tsc` | **PASS** | local, after `npm ci` |
| Storefront ESLint | **PASS** | local |
| `audit-static.mjs` | **PASS** | 605 keys, 44 core + 16 Empire ops, 5 Empire tables, 28 FKs |
| Frontend CI | **PASS** | [48013157471](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/48013157471) |
| E2E — live Docker stack | **PASS 7/7** | [48013157467](https://github.com/hajiahmadandishmand41-code/empire/actions/runs/48013157467), includes the new journey leg |
| `next build` | **PASS** | via Frontend CI |

The E2E journey now proves end to end: the `fi_` seam returns a unit → native
`POST …/returns` answers **201** → native `POST …/claims` answers **201** with
status `open` → both are listed back → a second buyer gets **404** → posting to
an Empire path returns **404**.

### What CI caught that a static check could not

Five real defects in this stage's own work, each fixed on evidence:

1. `Gemfile.lock` still declared `ruby 4.0.9` while the image/CI ran 4.0.10 →
   every Bundler invocation exited 16, both Docker builds failed, E2E died.
2. A spec description contained an unescaped apostrophe → the file did not
   parse, so **zero** examples ran from it.
3. A guest-token example expected 200 from an endpoint that requires a JWT.
4. `:return_line_item` built without its required `return` association.
5. A draft order built in USD against an AFN-only store.

---

## 4. Security work carried in this branch

| Advisory | Fix | State |
| --- | --- | --- |
| CVE-2026-142590 / 142594 (rack) | `3.2.8 → 3.2.9` | **Fixed** — no longer reported |
| CVE-2026-144293 / 144294 (websocket-driver) | `0.9.1 → 0.9.2` | **Fixed** |
| CVE-2026-132825 (Ruby 4.0.9) | runtime `→ 4.0.10` (`.ruby-version`, lock `RUBY VERSION`, CI matrix, Docker ARG) | **Fixed** |
| GHSA-jm85-wxjw-3vv5, GHSA-v99p-m5vm-fqqc (image_processing 1.14.0) | needs ≥ 2.0.3 | **ACCEPTED** — documented, expiring 2027-03-08 |

### Resolved as a documented, expiring exception

`spree_core` pins `image_processing '~> 1.2'` (`>= 1.2, < 2.0`), and the first
patched release is 2.0.1 — so no dependency graph satisfying Spree can contain
a fixed version. Verified against the real gemspecs of **every released Spree**
(6.0.4, 6.0.5, 6.0.6, 6.0.7): all keep `~> 1.2`, so upgrading would not help
either, and editing Spree is forbidden.

Chosen path: a written acceptance in `.bundler-audit.yml`, enforced by
`scripts/audit-exceptions.mjs`:

- only the two named GHSA ids are ignored — any third advisory, on this gem or
  any other, still fails the job;
- the script **fails** if an entry loses its `justification`, its `owner`, or
  its `review_by` date — an exception cannot become permanent;
- **review date 2027-03-08**, or immediately when Spree declares `~> 2`.

The exposure analysis behind the acceptance (no client-chosen transformation
names, vips processor, no Empire call sites) is pinned by executable specs, so
it fails rather than quietly going stale.

---

## 5. Dependencies

**None added.** No new gem, npm package, or extension. Both endpoints use
Spree core models already in the lockfile. The storefront reuses existing UI
primitives.

---

## 6. Remaining items

| Item | Status |
| --- | --- |
| Guest (token-only) post-sale self-service | **Decision needed** — Empire's store namespace requires a JWT; guest returns work natively but are not exposed in the account UI |
| `image_processing` advisory | **Accepted** — documented, expiring 2027-03-08 (above) |
| PR #19 (Dependabot, 5 server deps) | Open — needs license/security/compat review before merge |
| PR #17 (agent skill library) | Open — unrelated to product code, untouched |
| PR #20 (representation route test) | Open — superseded for representation coverage by `main`; its two extra specs conflict add/add, needs rebase onto `main` |
| PR #9 (closed) seller RFQ desk | Recommend porting later as its own stage |
| Merge to `main`, deploy | **Not done** — requires explicit CEO approval |

---

## 7. Files changed

**Backend (new)**
`server/app/controllers/api/v3/store/empire/order_fulfillment_items_controller.rb`
`server/app/controllers/api/v3/store/empire/post_sale_reasons_controller.rb`
`server/spec/requests/empire/post_sale_spec.rb`

**Backend (modified)**
`server/config/routes.rb`, `server/config/locales/{en,fa-AF}.yml`,
`server/Gemfile.lock`, `server/.ruby-version`, `server/Dockerfile`

**Storefront**
`src/components/account/post-sale-panel.tsx` (new),
`src/components/account/order-detail.tsx`, `src/lib/api.ts`,
`src/locales/{en,fa-AF}.json`, `e2e/marketplace-journey.spec.ts`

**Docs / CI**
`docs/{AUDIT-2026-11-16,FEATURE-MATRIX,ARCHITECTURE,TESTING}.md`,
`docs/api/api-contract.json`, `README.md`,
`.github/workflows/backend-ci.yml`
