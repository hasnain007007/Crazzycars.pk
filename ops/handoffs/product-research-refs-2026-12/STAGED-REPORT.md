# Product Research Photo Refs — Staged Report (2026-12)

**Source zip:** `CrazzyCars_Product_Research_Photo_References.zip` (same 16 PNGs as `CrazzyCars_New_Product_Image_Batch.zip` + prompt)  
**Batch:** `CC-PHOTO-REFS-2026-12`  
**Mode:** Staged only — **no production Mongo writes, no publish, no deploy of listings**

## Asset check

| Check | Result |
| --- | --- |
| 16 PNGs present & readable | Pass |
| SHA-256 recorded | `SHA256SUMS.txt` |
| Contact sheets used | No — individuals only |
| Images cropped/redrawn | No |

## Draft products (8 groups)

| ID | Draft title | Slug | Images | Fitment |
| --- | --- | --- | ---: | --- |
| A | Carbon-Fiber-Look Quarter Window Louvers (Pair) — Fitment Unconfirmed | `carbon-fiber-look-quarter-window-louvers-pair-unassigned` | 01–05 | Unconfirmed |
| B | Suzuki Swift Sport Rear Pillar LED Light — Draft | `suzuki-swift-sport-rear-pillar-led-light-draft` | 06–07 | Partial (Swift Sport labeled; generation TBD) |
| C | White Quarter Window Louvers (Pair) — Fitment Unconfirmed | `white-quarter-window-louvers-pair-unassigned` | 08, 10–12 | Unconfirmed (kept separate from A) |
| D | Jetour T2 Rear Door / Wheel-Arch Protector — Draft | `jetour-t2-rear-door-protector-draft` | 09 | Partial (T2 labeled; exact accessory TBD) |
| E | Suzuki Alto New Quarter Lower Cover — Black (Draft) | `suzuki-alto-new-quarter-lower-cover-black-draft` | 13 | Partial |
| F | Toyota Corolla 2012 Quarter Lower Cover (Draft) | `toyota-corolla-2012-quarter-lower-cover-draft` | 14 | Partial |
| G | MG HS Mud Flaps Set (Draft) | `mg-hs-mud-flaps-set-draft` | 15 | Partial (4-piece visible) |
| H | Honda Civic X Quarter Lower Cover — Black (Draft) | `honda-civic-x-quarter-lower-cover-black-draft` | 16 | Partial |

Prices and stock: **unset** on all drafts (per brief).

## Image mapping

- **A:** 01 (main) → 02 → 03 → 04 → 05  
- **B:** 06 red graphic (main) → 07 yellow graphic  
- **C:** 08 (main) → 10 → 11 → 12  
- **D:** 09 only  
- **E–H:** single labeled poster each (13–16)

## Merchant confirmations still required

| ID | Must confirm before publish |
| --- | --- |
| A | Exact vehicle; price; stock; material |
| B | Swift Sport generation/years; one SKU vs two colour SKUs; price; stock; electrical notes if any |
| C | Exact vehicle; confirm not same as A; price; stock |
| D | Exact accessory name + piece count; years; price; stock |
| E | Merge vs live `suzuki-alto-rear-window-louvers`; years; price; more angles |
| F | Merge vs live `toyota-corolla-e140-2009-2012-carbon-window-quarter-covers`; finish; price |
| G | Exact MG HS years/variant; confirm 4-piece; price; fitted photos |
| H | Merge vs live `honda-civic-x-side-window-quarter-louver-covers-black`; price |

## Related live listings (do not auto-merge)

- `suzuki-alto-rear-window-louvers`
- `toyota-corolla-e140-2009-2012-carbon-window-quarter-covers`
- `honda-civic-x-side-window-quarter-louver-covers-black`
- Jetour T2: armrest tray / mirror covers already exist (different accessories)

## Files prepared

- `ops/handoffs/product-research-refs-2026-12/CATALOGUE.json`
- `ops/handoffs/product-research-refs-2026-12/CURSOR_PROMPT.txt`
- `ops/handoffs/product-research-refs-2026-12/SHA256SUMS.txt`
- `ops/handoffs/product-research-refs-2026-12/STAGED-REPORT.md`
- `ops/handoffs/product-research-refs-2026-12/images/` *(local PNGs — not committed as binaries)*
- `ops/scripts/import-photo-refs-2026-12.mjs`

## How to apply drafts later (after approval)

```bash
# on store container with handoff + media mounted
node ops/scripts/import-photo-refs-2026-12.mjs \
  --handoff=/path/to/product-research-refs-2026-12 \
  --media-root=/app/media \
  --apply
```

`--publish` is hard-refused.

## Explicit safety confirmation

- Production Mongo: **not modified** by this staging work  
- Listings: **not published**  
- Site deploy for these products: **not performed**  
- Unrelated products/prices/SEO: **unchanged**
