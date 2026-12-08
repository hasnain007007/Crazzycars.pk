# 08 — Performance Report

**Status:** BASELINE MEASURED (single-region curl TTFB; not full Lighthouse lab yet)

## TTFB / size (2026-12-08, auditor network)

| Page | TTFB (s) | Total (s) | HTML bytes | HTTP |
|------|----------|-----------|------------|------|
| Home `/` | 0.46 | 1.11 | 398,022 | 200 |
| Shop `/shop` | 0.40 | 0.90 | 299,419 | 200 |
| PDP sample | 0.47 | 1.02 | 250,935 | 200 |
| Checkout | 0.48 | 0.90 | 126,405 | 200 |

## Observations

- HTML payloads are large (RSC flight + embedded data) — primary optimization candidate
- CDN cache headers: `s-maxage=600, stale-while-revalidate=3600` on home
- Product images served as `.webp` under `/media/products/…`
- Prior FOUC fixes for shop filters exist in history

## Not claimed

No Core Web Vitals “pass” claimed without comparable Lighthouse before/after. Lab Lighthouse run is a follow-up action.
