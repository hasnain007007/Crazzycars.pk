# 02 — Frontend & Customer Experience

**Status:** DISCOVERED + CONFIRMED DEFECTS  
**Method:** Live HTTP probes 2026-12-08 + route inventory

## Live route matrix (selected)

| Path | Result | Notes |
|------|--------|-------|
| `/` | 200 | Home ~398KB HTML |
| `/shop` | 200 | Catalog |
| `/categories` | 200 | |
| `/cars` | 200 | Vehicle nav |
| `/checkout` | 200 | |
| `/account/login` | 200 | |
| `/track-order` | 200 | |
| `/faq`, policies, COD, advance-payment, contact | 200 | |
| `/sale`, `/wishlist` | 200 | |
| `/about-us` | 308 → `/about` | SEO canonical |
| `/blog` | 308 → `/blogs` | SEO canonical |
| `/search?q=led` | 308 → `/shop?q=led` | Intentional SEO collapse |
| **`/cart`** | **308 → `/shop`** | **CONFIRMED DEFECT** — next.config permanent redirect hid cart page |

## Issue CX-001 (P0/P1) — Cart URL broken

- **ID:** CX-001
- **Severity:** High
- **Module:** Storefront routing
- **Description:** Dedicated cart page exists (`app/cart/page.jsx`) but `next.config.mjs` permanently redirected `/cart` → `/shop`.
- **Evidence:** `curl -sSI https://crazzycars.pk/cart` → `308 location: /shop`; config lines previously at `source: "/cart"`.
- **Root cause:** Shopify-era leftover redirect treated cart as dead URL.
- **Fix:** Removed redirect in local tree (see Implementation Log).
- **Status:** FIXED IN CODE (not yet production-deployed pending owner approval)

## Other CX notes

- Product URLs are **flat slugs** on apex (`/toyota-corolla-...`) with `/products/:handle` resolution in middleware — matches sitemap.
- Cart/checkout still usable via drawer + `/checkout` while `/cart` was broken.
- Mobile bottom nav / header present (live HTML).
- Miss/404 matured to company recovery page (prior work `fa22b7f`/`792893e`).
- Accessibility: not fully audited with axe yet — follow-up recommended.

## Preserve identity

No redesign performed. Fixes are behavioral/routing only.
