/**
 * One plain delivery answer for a product, built only from the store rules
 * (config/store-policy.js, config/checkout-money.js) and Admin Settings → payment.
 * Lahore is the only city with a confirmed delivery time; no other city time is shown.
 */
import { STORE_POLICY } from "@/config/store-policy";
import { codBookingAmountForTotal, PREPAID_DISCOUNT_PERCENT } from "@/config/checkout-money";
import { productIsBulkyForShipping, productIsShopPaidFreight } from "@/lib/bulkyShipping";
import { productAllowsCod } from "@/lib/codEligibility";

const pkr = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

/** @returns {string[]} short sentences */
export function deliveryAnswerParts(product, { price, storePayment } = {}) {
  const parts = [];
  if (productIsShopPaidFreight(product)) {
    parts.push(
      "Delivery: no delivery charge at checkout. You pay the courier's freight when you collect the parcel from the courier's shop."
    );
  } else {
    const bulky = productIsBulkyForShipping(product);
    const fee = bulky ? STORE_POLICY.shipping.bulkyFeePKR || 500 : STORE_POLICY.shipping.standardFeePKR;
    parts.push(`Delivery: ${pkr(fee)}${bulky ? " (bulky item)" : ""} anywhere in Pakistan.`);
  }
  const lahore = STORE_POLICY.shipping.cityETAs?.lahore;
  if (lahore?.minDays && lahore?.maxDays) {
    parts.push(`Lahore orders usually arrive in ${lahore.minDays}–${lahore.maxDays} working days.`);
  }
  const p = Number(price) || 0;
  if (productAllowsCod(product) && STORE_POLICY.shipping.codAvailable) {
    parts.push(`Cash on Delivery: ${pkr(codBookingAmountForTotal(p))} booking advance for this item, the rest paid to the rider.`);
  } else {
    parts.push("This item is prepaid at checkout (no Cash on Delivery).");
  }
  const enabled = storePayment?.advancePaymentDiscountEnabled !== false;
  const pct = Number(storePayment?.advancePaymentDiscountPercent) || PREPAID_DISCOUNT_PERCENT;
  if (enabled && pct > 0 && !productIsShopPaidFreight(product)) {
    parts.push(`Pay the full amount online and get ${pct}% off.`);
  }
  return parts;
}
