/**
 * Exact money on an order, for the order journey: total, already paid, and what is still to
 * come in (for COD, what the courier collects at the door). Same rule as the courier booking
 * (lib/postex.js resolvePostexCodAmount): paid → nothing due, partial → total − paid, else total.
 */
export function orderMoney(order) {
  const total = Math.max(0, Math.round(Number(order?.pricing?.total ?? order?.total) || 0));
  const status = String(order?.paymentStatus || "unpaid").toLowerCase();
  const paid =
    status === "paid" ? total : status === "partial" ? Math.min(total, Math.max(0, Math.round(Number(order?.payment?.paidAmount) || 0))) : 0;
  const items = (Array.isArray(order?.items) ? order.items : []).reduce((n, it) => n + (Math.max(0, Number(it?.quantity) || 0) || 1), 0);
  const fromCourier = Math.max(0, Math.round(Number(order?.courierSettlement?.codCollected) || 0));
  return { total, paid, due: Math.max(0, total - paid), items, fromCourier };
}

