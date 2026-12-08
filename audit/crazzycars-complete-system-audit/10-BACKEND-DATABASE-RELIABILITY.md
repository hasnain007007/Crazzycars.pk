# 10 — Backend & Database Reliability

## Connection

- Mongoose shared across store/admin
- Health probes ping Mongo (`/api/health`)

## Indexes (product)

Defined in Product schema: status, compatibleVehicles, compatibleCars.make/model, fitmentType, generationId, text index on names/cars.

## Integrity findings (READ-ONLY)

- No duplicate SKUs/slugs detected in aggregate sample
- Fitment enum drift (DATA-001) — schema widened locally
- Parallel fitment stores / `isUniversal` drift / SKU uniqueness / over-linking — see DATA-002–009 in issue register (documented only; no production writes)
- Orders 766 / customers 472 — healthy ratio for COD storefront

## Concurrency / orders

- IdempotencyKey model supports duplicate submission defense
- Stock reservation behavior must stay covered by checkout tests before any stock-logic change

## Migrations

No production migrations applied. Proposed only: optional normalize `vehicle-specific` → `specific` (OWNER APPROVAL).
