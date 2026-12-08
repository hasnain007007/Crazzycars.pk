# 16 — Issue Register

| ID | Sev | Module | Description | Evidence | Root cause | Solution | Impl | Test | Blocker |
|----|-----|--------|-------------|----------|------------|----------|------|------|---------|
| CX-001 | High | Storefront | `/cart` 308 to `/shop` | Live curl + next.config | Shopify leftover | Remove redirect | FIXED IN CODE | added | Owner deploy |
| DATA-001 | Med | Catalog | fitmentType enum drift | Mongo aggregate | Legacy values | Widen enum; optional normalize | FIXED IN CODE | schema | Owner migrate? |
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
