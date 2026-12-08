# 16 — Issue Register

| ID | Sev | Module | Description | Evidence | Root cause | Solution | Impl | Test | Blocker |
|----|-----|--------|-------------|----------|------------|----------|------|------|---------|
| CX-001 | High | Storefront | `/cart` 308 to `/shop` | Live curl + next.config | Shopify leftover | Remove redirect | FIXED IN CODE | added | Owner deploy |
| DATA-001 | Med | Catalog | fitmentType enum drift | Mongo aggregate | Legacy values | Widen enum; optional normalize | FIXED IN CODE | schema | Owner migrate? |
| DATA-002 | Med | Catalog | Triple fitment stores can diverge | Code paths | CSV/seed vs admin sync | Harden sync; audit mixed docs | DOCUMENTED | — | Owner prioritize |
| DATA-003 | Med | Catalog | isUniversal vs fitmentType drift | Defaults + dual checks | Dual flags | Single source of truth on save | DOCUMENTED | — | — |
| DATA-004 | Med | Catalog | inventory.sku not unique | Schema indexes | No unique constraint | Optional unique / admin warn | DOCUMENTED | — | Owner decide |
| DATA-005 | Low | Catalog | Orphan top-level `fitment` object | product-specs.mjs | Legacy field | Migrate reads to vehicleCompatibility | DOCUMENTED | — | — |
| DATA-006 | Med | Catalog | Vehicle ID over-link via family prefix | syncCompatibleVehicles.js | Prefix+year heuristic | Tighten match rules | DOCUMENTED | — | Careful change |
| DATA-007 | Low | Store | Slug heuristic multi-hit | resolveProductSlug.js | Prefix/shortest pick | Prefer exact+previousSlugs only | DOCUMENTED | — | — |
| DATA-008 | Low | Catalog | CarCatalog vs legacy CarModel dual system | Models coexist | Migration incomplete | Prefer CarCatalog+Vehicle | DOCUMENTED | — | — |
| DATA-009 | Med | Catalog | semi-universal query vs exception logic | productVehicleQuery vs matches | Ambiguous semantics | Owner define; align filters | DOCUMENTED | — | Owner decide |
| SEC-002 | Med | Admin API | count soft-200 | Live 200 | Soft fail design | Return 401 | DEPLOYED | live | — |
| SEC-003 | Low | Webhook | GET leaked env names | Live JSON | Debug GET | 405 | DEPLOYED | live | — |
| SEC-004 | High | Infra | Coolify :8000 public | ss/curl | Docker publish | Bind 127.0.0.1 | LIVE | curl timeout | Compose upgrades may revert |
| PERF-001 | Med | Storefront | Large HTML | 250–400KB | RSC payload | Defer non-critical | PENDING | — | — |
| PAY-001 | High | Ops | Screenshot≠settlement | Code/policy | Manual verify | Keep process; train staff | DOCUMENTED | — | — |
| SEO-002 | Low | SEO | FAQPage overuse risk | PDP sample | Template FAQs | Spot-check | PENDING | — | — |
| CHK-001 | High | Checkout | Web double-submit duplicates | Mobile has key; web did not | Missing Idempotency-Key | Add web idempotency | FIXED IN CODE | pending deploy | Owner deploy |
| CHK-002 | Med | Checkout | Min order bypass via API | enforceMinOrder false on site | Intentional asymmetry | Enforce on server | FIXED IN CODE | pending deploy | Owner deploy |
| CHK-003 | Med | Checkout | Option shipping surcharge dropped | totalSurcharge unused | Dead accumulate | Add to shippingCost | FIXED IN CODE | pending deploy | Owner deploy |
| CHK-004 | Low | Settings | Prepaid enabled w/o account # | pakistaniPaymentMethods.js | Weak gate | Owner config / future gate | DOCUMENTED | — | — |
| SEC-011 | High | Admin settings | Courier API keys in GET JSON | Code review / settings GET | Incomplete redaction | Mask + omit-blank PUT | FIXED IN CODE | unit | Owner deploy |
