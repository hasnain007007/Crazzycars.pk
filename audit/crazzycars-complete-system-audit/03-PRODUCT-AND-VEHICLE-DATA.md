# 03 — Product Catalogue & Vehicle Compatibility

**Status:** DISCOVERED (schema + READ-ONLY DB)

## Product model (actual)

File: `storecraft-store/lib/models/Product.model.js` (mirrored in admin)

Key fields:
- Identity: `name`, `slug`, `articleNo` (SKU), `status` active|inactive|draft
- Media: `media.images[]` with alt/label/placeholder flags
- Pricing/stock: price fields + variations / combinations / add-ons
- Fitment:
  - `isUniversal`
  - `compatibleVehicles[]` → Vehicle ObjectIds
  - `compatibleCars[]` legacy make/model/year/generationId rows
  - `vehicleCompatibility.fitmentType` + `vehicles[]`
- SEO: `seo.*`, `metaTitle`, `redirectTo`, `securityHold`

### Fitment types (schema vs live)

Schema originally: `universal | specific | semi-universal`  
Live DB also contains: `vehicle-specific` (3), `unverified` (14), null (2)

| fitmentType | count |
|-------------|-------|
| specific | 470 |
| semi-universal | 314 |
| universal | 61 |
| unverified | 14 |
| vehicle-specific | 3 |
| null | 2 |

**Issue DATA-001 (Medium):** Enum mismatch — Mongoose rejects/strips unknown values on save.  
**Fix:** Expanded enum locally to include `vehicle-specific` and `unverified`.  
**Owner decision:** Whether to normalize `vehicle-specific` → `specific` in a future READ-WRITE migration (not applied).

## Car catalog hierarchy (actual)

`CarCatalog` make document embeds `models[]` (generation-ish):
- make: name, slug, segment car|bike, order, logo
- model: name, slug, yearFrom/yearTo, years[], generation, nickname, bodyStyle, variants[]

Live makes (17): Toyota(15 models), Honda(10), Suzuki(6), Hyundai(4), KIA(4), BYD(3), …  
Separate `vehicles` collection: 101 docs (Shop-by-Car generations).

**Compatibility states requested in brief (Exact Fit / Compatible With Modification / Universal / Unverified):**  
Partial overlap only — platform uses `universal | specific | semi-universal | unverified` (+ legacy). Do **not** invent Exact Fit labels without owner mapping.

## Data quality (READ-ONLY)

- Duplicate SKU groups: **0**
- Duplicate slug groups: **0**
- Active products with no images: **0**
- Active 806 / draft 53 / inactive 5

## Product page recommendations (not invented fitment)

Verified improvements already partially present: FAQ JSON-LD, Offer shipping details, fitment selectors in UI components (`car-fit-selector` tests exist).  
Further content (package contents, dimensions) only where admin fields exist — do not fabricate.
