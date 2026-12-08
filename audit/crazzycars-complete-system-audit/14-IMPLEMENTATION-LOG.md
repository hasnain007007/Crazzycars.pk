# 14 — Implementation Log

## IMPL-001 — Restore `/cart` route

- **Problem:** Permanent 308 `/cart` → `/shop` hid cart page
- **Root cause:** `next.config` redirect **and** `app/cart/page.jsx` `permanentRedirect("/shop")`
- **Files:** `next.config.mjs`, `app/cart/page.jsx`, `components/store/CartPageView.jsx`, `app/cart/layout.jsx`
- **Change:** Removed config redirect; replaced page redirect with real cart UI
- **Tests:** `tests/cart-route-not-shop-redirect.test.mjs`
- **Status:** **DEPLOYED + LIVE VERIFIED** `7291696` (2026-12-08) — see `19-PRODUCTION-RELEASE-REPORT.md`

## IMPL-002 — Fitment enum drift

- **Problem:** Live values `unverified`, `vehicle-specific` outside Mongoose enum
- **Files:** `storecraft-store/lib/models/Product.model.js`, `storecraft-admin/lib/models/Product.model.js`
- **Change:** Extended enum
- **Status:** FIXED IN CODE · no DB write

## Prior security (already DEPLOYED)

- `5bdb5be` abandoned-cart count 401 + PostEx GET 405
- Coolify bind localhost (infra)

## IMPL-003 — Web checkout idempotency + min order + surcharge

- **Evidence:** [Explore store checkout](6355018d-2dcb-4919-b949-ce1ae97c6cf9)
- **Files:** `app/api/checkout/route.js`, `lib/checkout/webCheckoutIdempotency.js`, `lib/checkout/createStoreOrder.js`, `components/store/CheckoutView.jsx`
- **Status:** FIXED IN CODE · **DEPLOYED: NO** (await owner approval / Coolify)

## IMPL-004 — Redact courier API keys on admin settings

- **Evidence:** [Explore courier/admin security](43d7fc9f-3b2f-4c64-a528-082793b5f31d)
- **Problem:** Any authenticated admin could read PostEx / Run Courier API keys via `GET /api/settings`
- **Root cause:** `redactSettingsSecrets` masked CAPI/payment leftovers but not courier keys
- **Files:** `storecraft-admin/lib/redactSettingsSecrets.js`, `app/api/settings/route.js`, `components/settings/SettingsPage.jsx`, `components/postex/PostexApp.jsx`, `components/runcourier/RunCourierApp.jsx`
- **Change:** Mask keys + `*Configured` flags on GET; omit blank keys on PUT; UI placeholders “leave blank to keep”
- **Tests:** `storecraft-admin/tests/redactSettingsSecrets.test.mjs`
- **Status:** FIXED IN CODE · **DEPLOYED: NO**
