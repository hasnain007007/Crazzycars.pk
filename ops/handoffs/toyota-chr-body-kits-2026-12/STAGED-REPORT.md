# Toyota C-HR Body Kits — Staged vs Live

**Date:** 2026-12-12  
**Batch:** `CC-CHR-BODY-KITS-2026-12`

## Verdict

| Scope | Status |
| --- | --- |
| Staged import pack (catalogue + script + dry-run plan) | **Done** |
| Five source PNGs on disk | **Blocked — not found / not uploaded** |
| Production Mongo insert | **Not done** (no `--apply`; awaiting PNGs + approval) |
| Publish / deploy / live storefront URLs | **Not done** |

Live conflict check (read-only): both slugs, SKUs, and importKeys are free. No Toyota C-HR vehicle catalog row exists.

---

## Prepared products (exactly two)

### 1. White
| Field | Value |
| --- | --- |
| Title | Toyota C-HR Complete Body Kit – White |
| Proposed URL | https://crazzycars.pk/toyota-chr-complete-body-kit-white |
| Slug | `toyota-chr-complete-body-kit-white` |
| SKU / articleNo | `CC-CHR-BK-WHT` |
| importKey | `crazzycars-chr-bk:white` |
| Price | PKR **17,000** (regular + sale) |
| Includes | front bumper kit, rear bumper kit, side skirts kit |
| Images (order) | 01 front (main) → 02 rear → 03 side |
| Status when applied | `draft` + `securityHold` until `--publish` |

### 2. Red
| Field | Value |
| --- | --- |
| Title | Toyota C-HR Complete Body Kit – Red |
| Proposed URL | https://crazzycars.pk/toyota-chr-complete-body-kit-red |
| Slug | `toyota-chr-complete-body-kit-red` |
| SKU / articleNo | `CC-CHR-BK-RED` |
| importKey | `crazzycars-chr-bk:red` |
| Price | PKR **17,000** (regular + sale) |
| Includes | front bumper kit, rear bumper kit (**no side skirts**) |
| Images (order) | 04 front (main) → 05 rear |
| Status when applied | `draft` + `securityHold` until `--publish` |

---

## Image mapping

| Product | Order | Source file | Role | Alt (staged) |
| --- | --- | --- | --- | --- |
| White | 1 | `01_toyota_chr_white_front.png` | front (main) | Toyota C-HR complete body kit in white — front bumper styling view, CrazzyCars.pk |
| White | 2 | `02_toyota_chr_white_rear.png` | rear | … rear bumper styling view … |
| White | 3 | `03_toyota_chr_white_side.png` | side | … side skirts styling view … |
| Red | 1 | `04_toyota_chr_red_front.png` | front (main) | Toyota C-HR body kit in red — front bumper styling view, CrazzyCars.pk |
| Red | 2 | `05_toyota_chr_red_rear.png` | rear | … rear bumper styling view … |

Media path after apply: `/media/products/{slug}-{role}-{sha10}.png` + existing `-sm/-400/-800/-1200.webp` derivatives.

---

## Category / fitment / SEO (staged policy)

- **Categories used:** `body-kits-extensions` + `exterior` (existing). Prompt’s “Body Kits > Toyota > C-HR” tree does **not** exist as subcategories; **not invented**.
- **Fitment:** `vehicleCompatibility.fitmentType = unverified`; no year ranges; no C-HR vehicle page created.
- **Stock:** quantity `0`, not invented.
- **COD:** `codEligible: false` (matches peer body kits).
- **SEO:** meta titles from brief; unique meta descriptions in `CATALOGUE.json`; drafts stay `noindex` until publish.

---

## Files changed (staged)

- `ops/scripts/import-toyota-chr-body-kits.mjs`
- `ops/handoffs/toyota-chr-body-kits-2026-12/CATALOGUE.json`
- `ops/handoffs/toyota-chr-body-kits-2026-12/images/README.md`
- `ops/handoffs/toyota-chr-body-kits-2026-12/import-out/plan-dry-run.json`
- `ops/handoffs/toyota-chr-body-kits-2026-12/import-out/REPORT-dry-run.md`
- `ops/handoffs/toyota-chr-body-kits-2026-12/STAGED-REPORT.md`

---

## Test results

| Check | Result |
| --- | --- |
| Exactly two catalogue rows | Pass |
| Both prices PKR 17,000 | Pass |
| White 3 images / red 2 images | Pass (slots defined) |
| Red excludes side skirts | Pass (validated in script) |
| Slug conflict on live DB | Pass (0 conflicts) |
| Dry-run without live writes | Pass |
| Source PNGs present | **Fail — 5/5 missing** |
| `--apply` / cart / live PDP | **Not run** (blocked) |

---

## Approvals still required

1. Upload the five exact PNGs into `ops/handoffs/toyota-chr-body-kits-2026-12/images/`.
2. Explicit OK to run `--apply` (creates drafts + copies media on VPS).
3. Explicit OK to `--publish` (clear hold, `status=active`).
4. Optional: approve adding a Toyota C-HR vehicle catalog entry (not part of this pack).
