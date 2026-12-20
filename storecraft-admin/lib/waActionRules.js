/**
 * What a customer's Yes / No link may do, by order status. Pure — used by the wa-action route.
 * A late tap must never pull an order back (e.g. "shipped" to "confirmed") or cancel a parcel
 * that is already on its way.
 */
const OPEN = new Set(["pending", "confirmed"]);
const CANCELLED = new Set(["cancelled", "refunded"]);

/** @returns {{ result: "apply" | "already" | "blocked", reason?: "cancelled" | "in_progress" }} */
export function customerActionRule(order, action) {
  const status = String(order?.orderStatus || "pending").toLowerCase();
  if (action === "confirm") {
    if (CANCELLED.has(status)) return { result: "blocked", reason: "cancelled" };
    if (order?.codConfirmed) return { result: "already" };
    return { result: "apply" };
  }
  if (CANCELLED.has(status)) return { result: "already" };
  return OPEN.has(status) ? { result: "apply" } : { result: "blocked", reason: "in_progress" };
}

/** Status after a "Yes": only an order still waiting moves; later stages stay where they are. */
export function statusAfterConfirm(order) {
  const status = String(order?.orderStatus || "pending").toLowerCase();
  return OPEN.has(status) ? "confirmed" : status;
}
