# 05 — Checkout, Payment & Orders

**Status:** DISCOVERED + FIXED IN CODE (CHK-001–003 awaiting deploy)  
**Evidence:** [Explore store checkout](6355018d-2dcb-4919-b949-ce1ae97c6cf9)

## Customer journey (code)

1. Cart (`CartContext` localStorage `cart_items` + drawer + `/cart`)
2. `/checkout` → `CheckoutView.jsx`
3. `POST /api/checkout` → `createStoreOrderFromRequest` (`orderSource: "site"`)
4. Success / confirmation
5. Advance / COD booking WhatsApp screenshot (manual staff verify — PAY-001)

Mobile: `POST /api/mobile/v1/orders` + quote route share the same `createStoreOrder.js` math.

## Checkout math (server authority)

```
total = Σ(DB unit prices × qty) − (coupon + prepaid% on non-COD) + MAX(zone(weight), floor 250|500|0) + option shipping surcharges
COD advance = min(total, max(tier 300|600|1000, product % advances)); balance on delivery
```

- Client `unitPrice` is **not** trusted (`createStoreOrder.js`).
- Zone quote ignores merchandise subtotal; floors from `config/store-policy.js`; body-kit-only freight can be Rs 0 (`shopPaidFreightOnly`).
- Stock: pre-check then conditional `$inc` after `Order.create`; failure cancels order (409).

## Payment methods (CONFIRMED in code)

Keys: `cod`, `jazzcash`, `easypaisa`, `bankTransfer`, `hbl`, `meezan`, `ubl`.  
`stripe` / `paypal` rejected on storefront (still in Order enum historically).  
No JazzCash/bank webhooks — WhatsApp instructions + admin confirmation.

## Issues

| ID | Sev | Finding | Status |
|----|-----|---------|--------|
| CHK-001 | High | Web lacked Idempotency-Key (mobile had it) | FIXED IN CODE `e97388a` |
| CHK-002 | Med | Web `enforceMinOrder: false` | FIXED IN CODE |
| CHK-003 | Med | Option `shippingPriceSurcharge` not billed | FIXED IN CODE |
| CHK-004 | Low | JazzCash/banks enable without account # (Easypaisa gated) | DOCUMENTED |
| CHK-005 | Low | Cart localStorage prices can differ from DB until checkout | DOCUMENTED — server wins |
| PAY-001 | High | Screenshot ≠ settlement | DOCUMENTED process |
| ORD-001 | Low | Mobile network flaky retries | Mitigated by mobile + web idempotency (post-deploy) |

## Business policy

Do not invent COD amounts. Live `/cash-on-delivery` and `/advance-payment` are customer-facing truth; conflicts → owner decision, leave config unchanged.
