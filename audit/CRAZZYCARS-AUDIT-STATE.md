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
| 1 Architecture discovery | DONE → `01-SYSTEM-ARCHITECTURE.md` |
| 2 Frontend/CX | DONE → `02-…` + CX-001 fixed in code |
| 3 Product/vehicle | DONE → `03-…` + DATA-001 enum fix |
| 4 Admin | DONE → `04-…` |
| 5 Checkout/payments | DONE → `05-…` (evidence-based; no policy invention) |
| 6 Shipping/CS | DONE → `06-…` |
| 7 SEO | DONE → `07-…` |
| 8 Performance | DONE baseline → `08-…` (Lighthouse lab still follow-up) |
| 9 Security | DONE → `09-…` |
| 10–13 | DONE → `10`–`13` |
| 14 Implementation | DONE local + test; deploy per owner |
| 15 Reports | DONE → full `01`–`18` + `issues.json` |

## Serving tenant (CONFIRMED)

- Storefront: `https://crazzycars.pk` → Docker `crazzycars-store` (Next.js 16.3.8)
- Admin: `https://admin.crazzycars.pk` → Docker `crazzycars-admin`
- Coolify panel: `https://panel.crazzycars.pk` (localhost-bound :8000)
- Mongo: `sialkot-mongo` DB `crazzycars_motorsports` (URI masked)
- Branch: `vps-test` @ `5bdb5be` (pre-audit HEAD)

## Read-only DB snapshot (2026-12-08)

- products 864 (active 806, draft 53, inactive 5)
- orders 766, customers 472, categories 84
- carcatalogs 17 makes, vehicles 101, users 5 (admin)
- reviews 1175, cartsessions 480, blogposts 42
- dup articleNo groups: 0; dup slug groups: 0; active with no images: 0
- fitmentType mix includes legacy values outside old schema enum

## Code changes this audit (local)

1. Remove `next.config` permanent redirect `/cart` → `/shop` (CONFIRMED DEFECT)
2. Expand Product `vehicleCompatibility.fitmentType` enum to include `vehicle-specific`, `unverified`

## Next exact actions

1. Finish report set 01–18
2. Add regression test for `/cart` not redirecting to `/shop`
3. Pull subagent findings into 05/06
4. Run local lint/tests for touched files
5. Stop before production deploy — request owner approval

## Follow-up 2026-12-08 (checkout subagent)

Incorporated [Explore store checkout](6355018d-2dcb-4919-b949-ce1ae97c6cf9): implemented CHK-001/002/003 in code.
