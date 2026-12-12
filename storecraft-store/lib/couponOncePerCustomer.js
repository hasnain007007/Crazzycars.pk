/**
 * "One use per customer" coupons: has this phone number already used the code on an order?
 * Cancelled orders don't count. Matches 03xx…, 92xx… and spaced numbers alike.
 */
export function phoneSuffixRegex(phone) {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.length < 10) return null;
  return new RegExp(`${d.slice(-10).split("").join("\\D*")}\\D*$`);
}

export async function couponUsedByPhone(Order, code, phone) {
  const rx = phoneSuffixRegex(phone);
  const c = String(code || "").trim().toUpperCase();
  if (!rx || !c) return false;
  const hit = await Order.exists({
    couponCode: c,
    orderStatus: { $ne: "cancelled" },
    $or: [{ "shippingAddress.phone": rx }, { "customer.phone": rx }],
  });
  return Boolean(hit);
}
