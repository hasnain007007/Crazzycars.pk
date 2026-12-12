/**
 * Advance-payment badge helpers for admin orders.
 */
export function resolveAdvanceBadge(order) {
  const advanceRequired = Math.max(0, Number(order?.payment?.advanceRequired) || 0);
  if (advanceRequired <= 0) return null;
  const status = String(order?.paymentStatus || "unpaid").toLowerCase();
  if (status === "paid" || status === "refunded" || status === "failed") return null;
  const paid = Math.max(0, Number(order?.payment?.paidAmount) || 0);
  if (paid + 0.5 >= advanceRequired) {
    return { kind: "received", label: "Advance received" };
  }
  // Sent to the courier (or finished) without it: the advance is no longer "due" — the
  // customer pays the full amount on delivery.
  if (advanceSkipped(order)) return null;
  return { kind: "pending", label: "Advance pending" };
}

/** Order went ahead without the booking advance (booked with a courier, or already finished). */
export function advanceSkipped(order) {
  const os = String(order?.orderStatus || "pending").toLowerCase();
  if (["shipped", "delivered", "returned", "cancelled", "refunded"].includes(os)) return true;
  return Boolean(order?.trackingNumber || order?.tracking?.number);
}
