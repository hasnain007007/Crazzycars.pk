# Toyota C-HR Body Kits — Import Plan

- Generated: 2026-12-12T18:38:29.782Z
- Mode: **DRY-RUN (staged only)**
- Image pack ready: **NO — missing PNGs**
- Missing: `01_toyota_chr_white_front.png`, `02_toyota_chr_white_rear.png`, `03_toyota_chr_white_side.png`, `04_toyota_chr_red_front.png`, `05_toyota_chr_red_rear.png`
- Live DB writes: **none**

| Title | Slug | Price | Images | Status |
| --- | --- | ---: | ---: | --- |
| Toyota C-HR Complete Body Kit – White | `toyota-chr-complete-body-kit-white` | 17000 | 3 | draft |
| Toyota C-HR Complete Body Kit – Red | `toyota-chr-complete-body-kit-red` | 17000 | 2 | draft |

## Approvals still required
1. Supply the five exact PNGs into `images/`.
2. Explicit OK to run `--apply` against production Mongo (draft + securityHold).
3. Explicit OK to `--publish` (clear hold, status=active).
4. Optional: add Toyota C-HR vehicle catalog page (not invented by this pack).

Plan JSON: `ops/handoffs/toyota-chr-body-kits-2026-12/import-out/plan-dry-run.json`
