# 04 — Admin Panel Audit

**Status:** DISCOVERED + prior live security verification

## Surface

- Host: `https://admin.crazzycars.pk`
- Pages: **61** under `app/(admin)/…`
- API routes: **160**
- Guard: `proxy.js` (JWT page gate); APIs via `getRequestUser` + capabilities

## Modules present (inventory)

Product/catalog, categories, car-catalog, product-options, orders, customers, invoices, finance/settlements, coupons, shipping, banners, featured-media, blog-manager, pages-manager, redirects, reviews, reports (sales/stock), PostEx, RunCourier, social import/settings, abandoned-carts, activity-log, users, settings, website-check, dashboard.

## Auth / access (live, 2026-12-08)

- Unauthenticated pages → 307 `/login`
- Sensitive APIs → 401 without cookie
- Fake JWT rejected
- Login rate limit: 5 / 15 min (`loginRateLimit.js`)
- Cookie: httpOnly, Secure in production, sameSite lax

### Fixes already live (pre-audit / early audit)

- SEC-ADMIN-001: abandoned-carts/count now 401 (`5bdb5be`)
- SEC-ADMIN-002: PostEx webhook GET no longer leaks secret header names (`5bdb5be`)
- SEC-INFRA-001: Coolify UI bound to 127.0.0.1:8000; use panel HTTPS

### Fixes in code (awaiting owner deploy)

- SEC-011: Courier API keys redacted on settings GET; blank PUT preserves existing keys (Settings / PostEx / Run Courier UIs updated)

## Usability opportunities (not implemented)

- Faster bulk fitment editing
- Clearer courier failure surfaces
- Settlement reconciliation UX
- Role matrix documentation in UI

## Do not duplicate

Improve existing modules rather than creating parallel dashboards.
