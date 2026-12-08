# 06 — Shipping & Customer Service

**Status:** DISCOVERED + SEC-011 FIXED IN CODE  
**Evidence:** [Explore courier/admin security](43d7fc9f-3b2f-4c64-a528-082793b5f31d)

## Couriers (actual)

| Integration | Role | Key paths |
|-------------|------|-----------|
| **PostEx** | Direct merchant API | `lib/postex.js`, `app/api/postex/*`, webhook `app/api/webhooks/postex` |
| **Run Courier** | Aggregator; **Leopards = `Leopard2`**, not a separate API | `lib/runcourier.js`, `app/api/runcourier/*` |
| **Order Hub** | External ops bridge calling same admin routes | `lib/orderhub.js`, `ORDERHUB_*_TOKEN` |

Booking requires `canManageOrders` + COD advance gate (`assertCodAdvanceAllowsDispatch`). Run Courier may opt-in PostEx fallback only when `allowPostexFallback === true`. RC rejects COD under Rs 500 (ops reliability).

## Webhooks

- Auth: `X-Webhook-Secret` vs env; `timingSafeEqual` (`postexWebhook.js` / `runcourierWebhook.js`)
- Run Courier **falls back** to `POSTEX_WEBHOOK_SECRET` if its own secret unset (SHIP-001)
- First ~20 payloads logged to Mongo (PII risk — SHIP-005)
- GET discovery disabled for PostEx (405) after harden
- PostEx unknown CN → 200; Run Courier unknown → 404 (SHIP-003 retry asymmetry)
- No event-id dedupe — repeated delivered events can re-fire lifecycle email when fields change (SHIP-002)
- PostEx WhatsApp path is **dry-run only** (logs preview; no provider send) — customers get email unless staff uses WA button (CS-001)

## Credential handling (SEC-011)

- **CONFIRMED DEFECT:** any logged-in role could read `courier.postexApiKey` / `runCourierApiKey` via `GET /api/settings`
- **FIXED IN CODE** `511c1b2` — mask on GET; omit blank on PUT; Settings/PostEx/RunCourier UI “leave blank to keep”
- **DEPLOYED: NO** until owner Coolify approval

## Other security notes (documented)

| ID | Sev | Finding |
|----|-----|---------|
| SEC-012 | Med | `WA_ACTION_SECRET` falls back to `JWT_SECRET` (`waActionToken.js`) — prefer dedicated secret |
| SEC-013 | Med | Order Hub write token mints staff-equivalent cookie — keep long/secret |
| SEC-014 | Low | Some PostEx track GETs are login-only, not `canManageOrders` |
| SHIP-001 | Med | Shared webhook secret fallback across PostEx/RC |
| SHIP-002 | Med | Webhook replay can re-dispatch customer emails |
| SHIP-003 | Low | RC 404 vs PostEx 200 on unknown tracking |
| SHIP-004 | Low | RC COD minimum Rs 500 |
| SHIP-005 | Low | Raw webhook payload retention in Mongo |
| CS-001 | Med | Tracking WhatsApp not auto-sent from PostEx webhook |

## Customer service channels

- WhatsApp: storefront widget, `wa.me` templates, signed wa-action links, abandoned-cart Meta Cloud API (admin)
- Email: Resend lifecycle via `orderEmailPlan.js` / `customerLifecycleEmail.js` (order CRUD, booking, webhooks)
- Contact `/api/contact`, track `/track-order`

## Testing rule

Never send real WhatsApp/email or create real courier bookings during audit automation.

## Recommended support workflow (proposal)

1. New order → confirm COD advance if required  
2. Book courier when payment/COD rules satisfied  
3. Sync tracking via email (and manual WA until CS-001 automated)  
4. Delivery / return / settlement in finance  
