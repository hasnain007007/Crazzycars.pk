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
