# 07 — Technical SEO, AEO & GEO

**Status:** LIVE SAMPLED 2026-12-08

## Technical

- `robots.txt` — allows catalog; disallows cart/checkout/account/api/search params noise
- Sitemap index with products, categories, cars, pages, blog, images
- Product URLs: flat apex slugs in sitemap (not `/products/…`)
- Canonical redirects: `/blog`→`/blogs`, `/about-us`→`/about`, `/search`→`/shop`
- Soft-404 aware miss page (no “404/not found” phrases in RSC)

## Structured data (PDP sample)

Toyota Corolla gear knob PDP includes among others:
`Product`, `Offer`, `BreadcrumbList`, `FAQPage`, `Brand`, `MerchantReturnPolicy`, `OfferShippingDetails`, `AutoPartsStore`, `Car` (fitment-related).

## AEO / GEO feeds

- `/llms.txt`, `/llms-full.txt`, `/ai.txt`, `/.well-known/ai.json`, `/feed/ai-catalog.json`

## Issues

| ID | Severity | Issue | Status |
|----|----------|-------|--------|
| SEO-001 | High | `/cart`→`/shop` 308 hurt UX and confused cart deep links | FIXED IN CODE |
| SEO-002 | Low | Ensure FAQPage only on pages with real FAQs (spot-check more PDPs) | PENDING review |

No fabricated ratings/GTINs introduced.
