# 03 — Product Catalogue & Vehicle Compatibility

**Status:** DISCOVERED (schema + READ-ONLY DB + code-path review)  
**Evidence refresh:** [Explore product/vehicle fitment](110f11ed-8127-49e4-ad72-7e09e0be0d42)

## Product model (actual)

Files (aligned): `storecraft-store/lib/models/Product.model.js`, `storecraft-admin/lib/models/Product.model.js`

| Area | Fields |
|------|--------|
| Identity | `name`, `slug` (unique), `articleNo` (partial unique when non-empty), `status` |
| Media | `media.images[]` |
| Pricing/stock | price + variations / combinations / add-ons; `inventory.sku` **not** uniquely indexed |
| Fitment flags | `isUniversal` (indexed) |
| ObjectId links | `compatibleVehicles[]` → `Vehicle` |
| Legacy rows | `compatibleCars[]` make/model/generation/year/generationId |
| Structured editor | `vehicleCompatibility.fitmentType`, `vehicles[]`, `categories[]`, `universalNote` |
| Merchandising | `primaryCarSlug`, `onCarPreviews[]`, `segment` car\|bike |
| Alias stock | `inventorySourceProductId` → parent Product |

**Not in Mongoose Product schema** but still read by storefront helpers: top-level `fitment` `{ universal, fits[], doesNotFit[], fitmentNote }` via `product-specs.mjs` — treat as **legacy/orphan** relative to admin save paths (DATA-005).

### Fitment types (schema vs live)

Persisted enum / shared constant: `universal | specific | semi-universal` (`lib/vehicleCompatibility.js`).  
Live DB also contains: `vehicle-specific` (3), `unverified` (14), null (2).

| fitmentType | count |
|-------------|-------|
| specific | 470 |
| semi-universal | 314 |
| universal | 61 |
| unverified | 14 |
| vehicle-specific | 3 |
| null | 2 |

**DATA-001 (Medium):** Enum mismatch — FIXED IN CODE (enum widened). Owner may still normalize `vehicle-specific` → `specific` (migration not applied).

**Customer-facing “Exact Fit”:** There is **no** `exact-fit` enum. Mobile only labels a filter match as `"exact"` (`lib/mobile/fitsVehicle.js`). Admin/PDP use Universal / Specific / Semi-Universal (“Fits Most Cars”). Do **not** invent Exact Fit / Compatible With Modification labels without owner mapping.

## Car catalog hierarchy (actual)

```
CarCatalog (one doc per Make)
  └── models[] (generation-ish: years, nickname, bodyStyle, variants[])
        └── ensureVehicleFromCatalog → Vehicle (Shop-by-Car /cars/[slug])
              └── Product.compatibleVehicles[]
```

| Layer | Collection / shape | Path |
|-------|-------------------|------|
| Make | `CarCatalog` | `lib/models/CarCatalog.model.js` |
| Nested generation | `models[]` inside make | same |
| Shop-by-Car page | flat `Vehicle` (101 live) | `lib/models/Vehicle.model.js` |
| Legacy parallel | standalone `CarModel` | `storecraft-store/lib/models/CarModel.model.js` |

Live makes (17): Toyota(15), Honda(10), Suzuki(6), Hyundai(4), KIA(4), BYD(3), …

## Storefront matching (actual)

| Entry | Mechanism |
|-------|-----------|
| `/cars/[slug]` | `buildVehiclePageProductFilter` — universal **not** auto-included unless linked |
| `/shop` + API | `carMake` / `carModel` / `carYear` → `buildMakeModelProductOr` |
| Fitment API | `GET /api/products/fitment` — excludes universal, scores matches |
| My car / fits | `GET /api/fits` + same vehicle filter |

Priority: (1) `compatibleVehicles` ObjectId, (2) `generationId` on rows, (3) legacy string `$elemMatch` with exclusive year overlap — no Corolla ⊃ Corolla Cross by title alone. Title conflict rejection is a **UI safety net** only (`rejectTitleModelConflicts`).

## Data quality (READ-ONLY)

- Duplicate `articleNo` groups: **0**; duplicate slug groups: **0**; active with no images: **0**
- Active 806 / draft 53 / inactive 5
- **Caveat:** `inventory.sku` / combo SKUs are **not** DB-unique (DATA-004) — zero dup `articleNo` does not prove zero inventory SKU collisions

## Integrity risks (documented; no auto DB rewrite)

| ID | Sev | Risk |
|----|-----|------|
| DATA-002 | Med | Three parallel stores (`compatibleVehicles`, `vehicleCompatibility.vehicles`, `compatibleCars`) can diverge on CSV/seed paths |
| DATA-003 | Med | `isUniversal` default false vs `fitmentType` default `universal` — code paths check one or both |
| DATA-004 | Med | No unique index on `inventory.sku` / variation SKUs |
| DATA-005 | Low | Orphan top-level `fitment` object read by specs/JSON-LD while admin edits `vehicleCompatibility` |
| DATA-006 | Med | `resolveCompatibleVehicleIds` family prefix match can over-link (e.g. Corolla → Axio) |
| DATA-007 | Low | Fuzzy `resolveProductSlug` multi-hit may pick shortest wrong product |
| DATA-008 | Low | Dual catalog (`CarCatalog`+`Vehicle` vs legacy `CarModel`) / `catalogModelSlug` mismatch |
| DATA-009 | Med | `semi-universal` semantics differ between car-page `$or` and `productMatchesVehicle` exception logic |

Admin write path (reference): PUT merges `vehicleCompatibility` → updates `compatibleCars`, `compatibleVehicles`, `isUniversal` (`storecraft-admin/app/api/products/[id]/route.js`). Backfill script exists: `storecraft-admin/scripts/backfill-fitment-generationId.mjs` (not run in this audit).

## Product page recommendations (not invented fitment)

Verified improvements already partially present: FAQ JSON-LD, Offer shipping details, fitment selectors (`car-fit-selector` tests).  
Further content (package contents, dimensions, Exact Fit labels) only with verified data / owner policy — do not fabricate.
