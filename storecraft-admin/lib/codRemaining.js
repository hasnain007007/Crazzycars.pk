import { codBookingAmountForTotal } from "../config/checkout-money.js";

/**
 * Cash the courier still has to collect on a partly paid (advance) COD order.
 * Always worked out from the current total, never from the saved remainingCod,
 * which goes stale when items are added after the advance was recorded.
 */
export function advancePaid(order) {
  return Math.max(0, Math.round(Number(order?.payment?.paidAmount ?? order?.payment?.amount) || 0));
}

export function partialRemainingCod(order, total) {
  const t = Math.max(0, Math.round(Number(total ?? order?.pricing?.total ?? order?.total) || 0));
  return Math.max(0, t - advancePaid(order));
}

/**
 * Hard stop before booking: the amount typed in the booking box must equal what the
 * customer still owes, unless the admin has confirmed the difference on purpose.
 * Returns null when it matches, else an error payload for a 409 reply.
 */
export function codAmountMismatch(requested, due) {
  if (requested == null || requested === "") return null;
  const r = Math.max(0, Math.round(Number(requested)));
  const d = Math.max(0, Math.round(Number(due) || 0));
  if (!Number.isFinite(r) || r === d) return null;
  return {
    success: false,
    code: "COD_AMOUNT_MISMATCH",
    requested: r,
    due: d,
    error:
      `The courier would collect Rs. ${r.toLocaleString()}, but this order still owes ` +
      `Rs. ${d.toLocaleString()} (order total minus advance).`,
  };
}

/**
 * Courier says "Delivered" on a COD order: record what was really collected.
 * advance + collected >= total → paid; otherwise partial with the shortfall still owed
 * (never trusts the saved remainingCod, which can be from before items were added).
 * `collected` = amount the courier was booked to collect, or null when unknown
 * (then we assume the full amount still owed was collected).
 */
export function applyCourierDeliveredPayment(order, { collected = null, actor = "Courier", source = "courier" } = {}) {
  if (String(order?.paymentStatus || "").toLowerCase() === "paid") return { changed: false };
  const total = Math.max(0, Math.round(Number(order?.pricing?.total ?? order?.total) || 0));
  const advance = advancePaid(order);
  const owed = Math.max(0, total - advance);
  const got =
    collected != null && Number.isFinite(Number(collected))
      ? Math.max(0, Math.round(Number(collected)))
      : owed;
  const paidNow = advance + got;
  if (!order.payment || typeof order.payment !== "object") order.payment = {};
  order.payment.paidAt = new Date();
  order.payment.paidAmount = paidNow;
  order.payment.amount = paidNow;
  const short = Math.max(0, total - paidNow);
  order.payment.remainingCod = short;
  order.paymentStatus = short > 0 ? "partial" : "paid";
  order.markModified?.("payment");
  if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
  order.statusHistory.push({
    status: order.paymentStatus,
    changedBy: actor,
    changedAt: new Date(),
    note:
      short > 0
        ? `Delivered via ${source}: courier collected Rs. ${got}, Rs. ${short} still owed by customer`
        : `Delivered via ${source}: COD collected, payment marked Paid`,
  });
  if (short > 0) {
    if (!Array.isArray(order.timeline)) order.timeline = [];
    order.timeline.push({
      status: "cod_short",
      title: "Courier collected less than owed",
      description: `Total Rs. ${total}, advance Rs. ${advance}, courier collected Rs. ${got}. Customer still owes Rs. ${short}.`,
      timestamp: new Date(),
      by: "system",
    });
    order.markModified?.("timeline");
  }
  return { changed: true, short, paidNow };
}

/** Amount PostEx was booked to collect: saved at booking, else what PostEx tracking reports. */
export function postexCollectedAmount(order, live) {
  const saved = order?.postexCodAmount;
  if (saved != null && Number.isFinite(Number(saved))) return Math.round(Number(saved));
  const fromLive = live?.invoicePayment;
  if (fromLive != null && Number.isFinite(Number(fromLive))) return Math.round(Number(fromLive));
  return null;
}

/**
 * Admin changed items, discount or delivery on a COD order whose booking advance is still unpaid:
 * the advance follows the same Rs 300 / 600 / 1,000 tiers as checkout for the new total, and the
 * saved cash-on-delivery balance is total minus that advance. Orders with a product % advance,
 * or where any payment was already recorded, are left alone. Returns true when it changed anything.
 */
export function refreshUnpaidBookingAdvance(order) {
  const pay = order?.payment;
  if (!pay || typeof pay !== "object") return false;
  if (String(order?.paymentStatus || "").toLowerCase() !== "unpaid") return false;
  if (String(pay.advanceMode || "").toLowerCase() !== "booking") return false;
  if (Number(pay.advanceMaxPercent) > 0 || advancePaid(order) > 0) return false;
  if (!(Number(pay.advanceRequired) > 0)) return false;
  const total = Math.max(0, Math.round(Number(order?.pricing?.total ?? order?.total) || 0));
  const advance = codBookingAmountForTotal(total);
  const remaining = Math.max(0, total - advance);
  if (Number(pay.advanceRequired) === advance && Number(pay.remainingCod) === remaining) return false;
  pay.advanceRequired = advance;
  pay.remainingCod = remaining;
  return true;
}
