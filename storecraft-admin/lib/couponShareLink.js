/** crazzycars.pk/?coupon=CODE — opening it applies the code at checkout. */
export function couponShareLink(code, base = "https://crazzycars.pk") {
  return `${String(base || "https://crazzycars.pk").replace(/\/$/, "")}/?coupon=${encodeURIComponent(code)}`;
}
