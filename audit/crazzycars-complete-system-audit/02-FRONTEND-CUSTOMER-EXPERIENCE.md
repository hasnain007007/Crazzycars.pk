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
| **`/cart`** | **200** “Your cart” | **LIVE VERIFIED** after `7291696` |

## Issue CX-001 (P0/P1) — Cart URL broken → fixed live

- **ID:** CX-001
- **Severity:** High
- **Module:** Storefront routing
- **Description:** `/cart` 308’d to `/shop`.
- **Evidence (pre-fix):** live 308; `next.config` redirect + `app/cart/page.jsx` `permanentRedirect("/shop")`.
- **Root cause:** Shopify-era leftover treated cart as dead URL at **both** config and page layers.
- **Fix:** Remove config redirect; replace page with `CartPageView` (`7291696`).
- **Status:** **DEPLOYED + LIVE VERIFIED** — see `19-PRODUCTION-RELEASE-REPORT.md`

## Other CX notes

- Product URLs are **flat slugs** on apex (`/toyota-corolla-...`) with `/products/:handle` resolution in middleware — matches sitemap.
- Cart/checkout still usable via drawer + `/checkout` while `/cart` was broken.
- Mobile bottom nav / header present (live HTML).
- Miss/404 matured to company recovery page (prior work `fa22b7f`/`792893e`).
- Accessibility: not fully audited with axe yet — follow-up recommended.

## Preserve identity

No redesign performed. Fixes are behavioral/routing only.
