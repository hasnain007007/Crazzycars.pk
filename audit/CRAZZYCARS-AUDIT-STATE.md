# CrazzyCars.pk — Complete System Audit State

Updated: 2026-12-08 (UTC+5 session)

## Scope rules (this assignment)

- Production MongoDB: **READ-ONLY**
- Production deploy: **OWNER APPROVAL REQUIRED** (do not auto-trigger Coolify for audit releases)
- Preserve stack, brand, URLs, customer/product data
- Reports: `audit/crazzycars-complete-system-audit/`

## Completed phases

| Phase | Status |
|-------|--------|
| 1–13 Discovery + module audits | DONE → `01`–`13` |
| 14 Implementation | DONE local (IMPL-001–004) |
| 15 Reports | DONE → full `01`–`18` + `issues.json` |

## Serving tenant (CONFIRMED)

- Storefront: `https://crazzycars.pk` → Docker `crazzycars-store` (Next.js 16.3.8)
- Admin: `https://admin.crazzycars.pk` → Docker `crazzycars-admin`
- Coolify panel: `https://panel.crazzycars.pk` (localhost-bound :8000)
- Mongo: `sialkot-mongo` DB `crazzycars_motorsports` (URI masked)
- Branch: `vps-test`

## Code changes this audit (local, awaiting owner deploy)

1. IMPL-001 — Remove `/cart` → `/shop` redirect
2. IMPL-002 — Widen Product `fitmentType` enum
3. IMPL-003 — Web checkout idempotency + enforce min order + bill option surcharge (`e97388a` lineage)
4. IMPL-004 — Redact PostEx / Run Courier API keys on admin settings GET; omit-blank on PUT (SEC-011)

## Already deployed (pre- / early-audit)

- `5bdb5be` abandoned-cart count 401 + PostEx GET 405
- Coolify bind localhost

## Next exact actions

1. Commit + push SEC-011 + audit doc updates to `origin/vps-test` (no manual Coolify trigger)
2. Owner: approve Coolify deploy of pending SHAs
3. Optional: Lighthouse lab, fitment normalize migration, panel Access, COD amount confirm, paid AI

## Outstanding (not blocking ship of SEC-011)

- PERF-001 large HTML / RSC
- SEO-002 FAQPage overuse spot-check
- PAY-001 screenshot ≠ settlement (process)
