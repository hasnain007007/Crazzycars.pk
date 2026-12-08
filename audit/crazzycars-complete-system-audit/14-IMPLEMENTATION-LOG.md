# 14 — Implementation Log

## IMPL-001 — Restore `/cart` route

- **Problem:** Permanent 308 `/cart` → `/shop` hid cart page
- **Root cause:** `storecraft-store/next.config.mjs` Shopify leftover redirect
- **Files:** `storecraft-store/next.config.mjs`
- **Change:** Removed `/cart` redirect; left `/search`→`/shop`
- **Tests:** `tests/cart-route-not-shop-redirect.test.mjs`
- **Status:** FIXED IN CODE · LOCALLY PREPARED · **DEPLOYED: NO** (owner approval required)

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
