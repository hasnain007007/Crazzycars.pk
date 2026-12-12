/**
 * Read a coupon code from a share link (?coupon=EID10 or ?discount=EID10).
 */

/** Codes are letters, numbers, - and _ (what admin saves, upper-cased). */
export function couponFromSearch(search) {
  const p = new URLSearchParams(search || "");
  const raw = String(p.get("coupon") || p.get("discount") || "").trim().toUpperCase();
  return /^[A-Z0-9_-]{2,30}$/.test(raw) ? raw : "";
}
