# 19 — Production Release Report (Controlled Cart Fix)

**Date (UTC):** 2026-12-08  
**Owner approval:** Explicit controlled production release for `/cart` fix  
**Result:** **LIVE VERIFIED SUCCESS**

## Release decision

| Item | Value |
|------|--------|
| Intended commits inspected | `9ebb36c` (cart redirect removal + fitment enum + audit docs), `95ede64` (state docs only) |
| Correct ancestry | `95ede64` is a child of `9ebb36c` |
| Gap found pre-deploy | `9ebb36c` removed `next.config` `/cart`→`/shop` but **`app/cart/page.jsx` still called `permanentRedirect("/shop")`**, so live kept returning **308** even on `ec15d4f` |
| Actual deploy SHA | **`7291696`** (`72916964df49a3ffa83c77acfc5d915624bb81b8`) — real `CartPageView` + hardened regression tests |
| Previous live | `ec15d4f` (auto-deployed earlier from `vps-test`; included checkout/SEC-011 already) |
| New live | `crazzycars-store:7291696`, `crazzycars-admin:7291696` |
| Rollback images tagged | `crazzycars-store:pre-cartpage-fix-20261208T192952Z`, `crazzycars-admin:pre-cartpage-fix-20261208T192952Z` (= prior `ec15d4f`) |

**Note on “unrelated changes”:** Coolify/`deploy-vps-test.sh` tracks `origin/vps-test` HEAD. At release start, production was already on `ec15d4f` (checkout + SEC-011 + incomplete cart config fix). This controlled release added only the missing cart **page** fix on top and redeployed HEAD `7291696`. No DB schema/data writes.

## Pre-deployment safety

| Check | Status |
|-------|--------|
| Production apps | `crazzycars-store` → crazzycars.pk; `crazzycars-admin` → admin.crazzycars.pk |
| Mongo target | `sialkot-mongo` / `crazzycars_motorsports` (URI fingerprint live `aef1004e2d04d2fc`; host+db verified; secrets not logged) |
| Mongo backup | **VERIFIED** `/data/crazzycars-mongo-backups/pre-cart-release-20261208T192952Z` — products.bson (864), orders.bson (766), archive `crazzycars_motorsports.tgz` (~17MB compressed / ~134MB dir) |
| Env/volumes/network | Existing Coolify/docker recreate path; no infra changes |
| DB mutations | None |

## Build & tests

| Check | Result |
|-------|--------|
| `tests/cart-route-not-shop-redirect.test.mjs` | Pass (3) — next.config, no `permanentRedirect`, CartPageView present |
| VPS Docker store build | Pass — Next 16.3.8; route `/cart` listed; CSS build guard OK |
| VPS Docker admin build | Pass (cached) |
| Deploy script | `FORCE=1 /data/crazzycars/scripts/deploy-vps-test.sh` → `=== deploy ok 7291696 ===` |
| last-success-sha | `72916964df49a3ffa83c77acfc5d915624bb81b8` |

Local monorepo `npm run build` from laptop still fails prebuild on unrelated `tests/merchant-feed.test.mjs` policy literals when scanning full repo; **Coolify/Docker store-only context builds cleanly** (authoritative for production).

## Live smoke (post-deploy)

| Probe | Result |
|-------|--------|
| `GET https://crazzycars.pk/cart` | **200** (was 308 → `/shop`) |
| Container `GET /cart` | **200**, body contains “Your cart”, no shop redirect |
| Store `/api/health` | ok, db ok, products 864 |
| Admin `/api/health` | ok |
| `/checkout` | 200 |
| `/shop` | 200 |
| Admin `/` | 307 → `/login` (auth gate intact) |
| `/api/products?limit=1` | success |
| `/api/shipping/calculate` (Lahore) | 200, shippingCost 250 |
| Real orders/payments | **Not** placed (per safety rules) |

## Rollback status

**Not required.** Ready path if needed:

```bash
# App-only rollback to pre-release images (no mongorestore unless data corruption)
docker stop crazzycars-store crazzycars-admin
# recreate from tagged images pre-cartpage-fix-20261208T192952Z using prior env snaps under /data/crazzycars/deploy/
# or FORCE redeploy previous SHA after checkout
```

Mongo restore only if data corruption (not indicated).

## Issues discovered during release

1. **CX-001 incomplete:** Config redirect removed earlier, but page-level `permanentRedirect` remained — **FIXED IN `7291696` + LIVE VERIFIED**.
2. OPS doc fingerprint `187aad8c44fe3a84` is **stale**; live URI fingerprint is `aef1004e2d04d2fc` (same host/db; update docs later — not a release blocker).

## Remaining owner decisions

1. Optional: normalize fitment DB values (`vehicle-specific` → `specific`) — still READ-WRITE gated  
2. Dedicated `WA_ACTION_SECRET` / separate Run Courier webhook secret (SEC-012 / SHIP-001)  
3. Lighthouse lab measurements  
4. Paid AI APIs (default: no)  
5. Confirm COD advance tiers still match business intent  
