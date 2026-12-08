# 20 — Recommendations Implementation

**Date:** 2026-12-08 / 2026-12-09  
**Trigger:** Owner asked to complete the post-audit recommendation set.

| Rec | Action | Status |
|-----|--------|--------|
| SEC-012 WA secret | `WA_ACTION_SECRET` generated + stored in `/data/crazzycars/runtime.env`; code warns on JWT fallback | DONE (inject on next deploy) |
| SHIP-001 RC webhook secret | Code no longer falls back to PostEx secret; `RUN_COURIER_WEBHOOK_SECRET` in runtime.env | DONE |
| CHK-004 prepaid gate | All non-COD methods require account/IBAN (store + admin helpers + mobile enable check) | DONE in code |
| DATA-006 over-link | Exact model match only (no Corolla→Axio prefix) | DONE in code + tests |
| SHIP-002 email dedupe | `orderStatusUpdate` history keyed per status | DONE in code |
| SHIP-003 RC unknown CN | Ack **200** like PostEx | DONE in code |
| Fitment labels | Exact Fit / Compatible With Modification / Universal / Unverified display map | DONE in code |
| Fitment migrate | `vehicle-specific`→`specific` on live Mongo | **APPLIED** (3 docs) |
| COD tiers | Live `/cash-on-delivery` matches 300/600/1000 | **CONFIRMED** |
| CS-001 WA tracking | Optional Cloud template path; default dry-run until `autoWhatsAppTracking` + `WHATSAPP_TRACKING_TEMPLATE` | DONE (safe default off) |
| Lighthouse lab | Mobile scores recorded in `lighthouse/summary.json` | DONE |

## COD confirmation

Live policy + code: under 5k → 300 · 5–10k → 600 · 10k+ → 1000. No code change required.

## CS-001 note

No real WhatsApp tracking messages were sent during implementation. Enabling requires Meta-approved `WHATSAPP_TRACKING_TEMPLATE` and Settings `courier.autoWhatsAppTracking=true`.
