/**
 * The top-bar booking / prepaid line. Kept apart from storePolicyCopy.js, which builds
 * the whole FAQ / returns / shipping copy at load, so the browser AnnouncementBar
 * only ships this one line. storePolicyCopy.js re-exports it.
 */
import { COD_ADVANCE_AMOUNT, PREPAID_DISCOUNT_PERCENT } from "../config/checkout-money.js";

export function announcementAdvanceDeliveryText(prepaidPercent = PREPAID_DISCOUNT_PERCENT) {
  const pct = Math.min(100, Math.max(0, Number(prepaidPercent) || PREPAID_DISCOUNT_PERCENT));
  return `COD from Rs. ${COD_ADVANCE_AMOUNT} booking · or ${pct}% off full payment`;
}
