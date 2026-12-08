# 05 — Checkout, Payment & Orders

**Status:** DISCOVERED (code + policy pages); calculation unit tests exist in repo

## Customer journey (code)

1. Cart (drawer + `/cart` page — see CX-001)
2. `/checkout` → `CheckoutView.jsx`
3. `POST /api/checkout` creates order
4. Success / confirmation views
5. Advance payment / COD booking advance WhatsApp screenshot flow (policy pages)

## Payment methods (CONFIRMED in code)

- **COD** with booking-advance / percent-advance rules (`codAdvance`, shipping-advance tests)
- **JazzCash** / **Easypaisa** keys in checkout UI
- **Bank / Meezan** transfer (manual verification via screenshot — not automated bank API)
- Body kits: COD blocked; prepaid required (FAQ + checkout eligibility)

## Protections observed

- `IdempotencyKey` model present
- Checkout characterization tests: `tests/checkout-characterization.test.js`
- COD eligibility tests: `tests/cod-eligibility.test.ts`
- Shipping advance tests: `tests/shipping-advance.test.js`

## Risks / gaps

| ID | Severity | Issue | Status |
|----|----------|-------|--------|
| PAY-001 | High | Payment screenshot ≠ automated settlement proof — relies on staff | DOCUMENTED — business process |
| PAY-002 | Medium | Public settings API exposes announcement/footer payment labels (expected for storefront) | Informational |
| ORD-001 | Medium | Need continued vigilance on duplicate submit (idempotency) under flaky mobile networks | Tests exist; monitor |

## Business policy

Do not invent new COD amounts. Live policy pages `/cash-on-delivery` and `/advance-payment` are source of customer-facing truth; checkout must stay aligned (owner decision if conflict found).


## Deep dive (subagent evidence)

Source: [Explore store checkout](6355018d-2dcb-4919-b949-ce1ae97c6cf9)

Canonical math in `lib/checkout/createStoreOrder.js`:

```
total = Σ(DB unit prices × qty) − (coupon + prepaid%) + MAX(zone, bulky floor 250|500|0) + option shipping surcharges
COD advance = min(total, max(tier 300|600|1000, product % advances))
```

Payment keys in code: `cod`, `jazzcash`, `easypaisa`, `bankTransfer`, `hbl`, `meezan`, `ubl` (stripe/paypal rejected on storefront).

### Issues from deep dive → implementation

| ID | Finding | Action |
|----|---------|--------|
| CHK-001 | Web checkout lacked idempotency (mobile had it) | FIXED IN CODE — `Idempotency-Key` + `webCheckoutIdempotency.js` |
| CHK-002 | `enforceMinOrder: false` on web API | FIXED IN CODE — now `true`; client min uses after-coupon |
| CHK-003 | `totalSurcharge` never added to shipping | FIXED IN CODE — added to `shippingCost` + UI total |
| CHK-004 | JazzCash/banks can enable without account details | DOCUMENTED — owner settings hygiene |
