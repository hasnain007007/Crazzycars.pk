/**
 * The website empties a cart once its order is placed, so a recovered cart's own subtotal is 0.
 * Look up the real order total so recovered value is counted correctly.
 */
import Order from "@/lib/models/Order.model";

/** Mutates and returns `carts`, setting `orderTotal` on recovered carts whose order is found. */
export async function attachOrderTotals(carts) {
  const list = Array.isArray(carts) ? carts : [];
  const ids = [];
  const numbers = [];
  for (const c of list) {
    if (c?.status !== "recovered") continue;
    if (c.convertedOrderId) ids.push(c.convertedOrderId);
    if (c.convertedOrderNumber) numbers.push(String(c.convertedOrderNumber));
  }
  if (!ids.length && !numbers.length) return list;

  const or = [];
  if (ids.length) or.push({ _id: { $in: ids } });
  if (numbers.length) or.push({ orderNumber: { $in: numbers } });
  const orders = await Order.find({ $or: or }).select("orderNumber pricing.total total").lean();

  const byId = new Map();
  const byNumber = new Map();
  for (const o of orders) {
    const total = Math.round(Number(o?.pricing?.total ?? o?.total) || 0);
    byId.set(String(o._id), total);
    if (o.orderNumber) byNumber.set(String(o.orderNumber), total);
  }
  for (const c of list) {
    if (c?.status !== "recovered") continue;
    const v =
      (c.convertedOrderId ? byId.get(String(c.convertedOrderId)) : undefined) ??
      (c.convertedOrderNumber ? byNumber.get(String(c.convertedOrderNumber)) : undefined);
    if (v != null) c.orderTotal = v;
  }
  return list;
}

