/**
 * "Everyone who bought": website orders and shop invoices grouped into one row per person.
 * People are matched by the last 10 digits of their phone (03xx…, 92xx…, +92 all match),
 * then by real email, then by account id.
 */
import { isGuestCheckoutEmail, resolveCustomerPhone } from "@/lib/guestCustomerDisplay";

/** Orders that don't count as money spent. */
const NOT_SPENT = new Set(["cancelled", "returned", "refunded"]);

export const BUYER_SEGMENTS = ["all", "returning", "one", "new", "lapsed"];
export const BUYER_SORTS = ["recent", "spent", "orders", "name"];
const LAPSED_DAYS = 90;

export function phoneKey(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : "";
}

/** 3001234567 → 03001234567 for Pakistani mobiles; other numbers as they came. */
export function displayPhone(key, fallback = "") {
  if (/^3\d{9}$/.test(key)) return `0${key}`;
  return String(fallback || key || "");
}

function ts(d) {
  const t = d ? new Date(d).getTime() : NaN;
  return Number.isFinite(t) ? t : 0;
}

/**
 * Normalise one sale (order or invoice) into what grouping needs.
 * @param {object} doc lean Order or Invoice
 * @param {"order"|"invoice"} kind
 */
export function saleFromDoc(doc, kind) {
  const isOrder = kind === "order";
  const email = String(doc?.customer?.email || doc?.shippingAddress?.email || "").trim().toLowerCase();
  const phoneRaw = isOrder
    ? resolveCustomerPhone({ phone: doc?.shippingAddress?.phone || doc?.customer?.phone, email })
    : String(doc?.customer?.phone || "");
  const customerId = doc?.customerId || doc?.customer?.customerId || null;
  return {
    kind,
    id: String(doc?._id || ""),
    number: String((isOrder ? doc?.orderNumber : doc?.invoiceNumber) || ""),
    name: String(doc?.customer?.name || doc?.shippingAddress?.name || "").trim(),
    phoneRaw: String(doc?.shippingAddress?.phone || doc?.customer?.phone || phoneRaw || ""),
    phone: phoneKey(phoneRaw),
    email: email && !isGuestCheckoutEmail(email) && email.includes("@") ? email : "",
    customerId: customerId ? String(customerId._id || customerId) : "",
    city: String((isOrder ? doc?.shippingAddress?.city : doc?.billingAddress?.city) || "").trim(),
    total: Math.max(0, Math.round(Number(doc?.pricing?.total ?? doc?.total) || 0)),
    status: String(isOrder ? doc?.orderStatus || "" : "invoice"),
    at: ts(doc?.createdAt),
  };
}

/** @param {ReturnType<typeof saleFromDoc>[]} sales */
export function groupBuyers(sales) {
  const groups = new Map();
  // Cancelled orders aren't purchases.
  const list = (sales || []).filter((s) => s && s.status !== "cancelled").sort((a, b) => a.at - b.at);
  for (const s of list) {
    const key = s.phone ? `p:${s.phone}` : s.email ? `e:${s.email}` : s.customerId ? `c:${s.customerId}` : `s:${s.kind}:${s.id}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        name: "",
        phone: "",
        phoneKey: s.phone,
        email: "",
        city: "",
        customerId: "",
        orders: 0,
        invoices: 0,
        spent: 0,
        firstAt: s.at,
        lastAt: 0,
        lastKind: "",
        lastId: "",
        lastNumber: "",
      };
      groups.set(key, g);
    }
    // Sorted oldest → newest, so the latest sale's details win.
    if (s.name) g.name = s.name;
    if (s.phone) g.phone = displayPhone(s.phone, s.phoneRaw);
    if (s.email) g.email = s.email;
    if (s.city) g.city = s.city;
    if (s.customerId) g.customerId = s.customerId;
    if (s.kind === "invoice") g.invoices += 1;
    else g.orders += 1;
    if (!NOT_SPENT.has(s.status)) g.spent += s.total;
    g.lastAt = s.at;
    g.lastKind = s.kind;
    g.lastId = s.id;
    g.lastNumber = s.number;
  }
  return [...groups.values()].map((g) => {
    const count = g.orders + g.invoices;
    return { ...g, count, avg: count ? Math.round(g.spent / count) : 0 };
  });
}

export function buyerSegment(b, segment, now = Date.now()) {
  switch (segment) {
    case "returning":
      return b.count >= 2;
    case "one":
      return b.count === 1;
    case "new":
      return now - b.firstAt <= 30 * 24 * 3600 * 1000;
    case "lapsed":
      return now - b.lastAt > LAPSED_DAYS * 24 * 3600 * 1000;
    default:
      return true;
  }
}

export function buyerStats(buyers, now = Date.now()) {
  const total = buyers.length;
  const returning = buyers.filter((b) => b.count >= 2).length;
  const spent = buyers.reduce((n, b) => n + b.spent, 0);
  return {
    total,
    returning,
    returningRate: total ? Math.round((returning / total) * 100) : 0,
    avgSpent: total ? Math.round(spent / total) : 0,
    newThisMonth: buyers.filter((b) => buyerSegment(b, "new", now)).length,
    counts: Object.fromEntries(BUYER_SEGMENTS.map((s) => [s, buyers.filter((b) => buyerSegment(b, s, now)).length])),
  };
}

export function searchBuyers(buyers, q) {
  const needle = String(q || "").trim().toLowerCase();
  if (!needle) return buyers;
  const digits = needle.replace(/\D/g, "");
  return buyers.filter(
    (b) =>
      b.name.toLowerCase().includes(needle) ||
      b.city.toLowerCase().includes(needle) ||
      b.email.includes(needle) ||
      (digits.length >= 3 && (b.phoneKey || "").includes(digits.replace(/^0/, "")))
  );
}

export function sortBuyers(buyers, sort) {
  const out = [...buyers];
  if (sort === "spent") out.sort((a, b) => b.spent - a.spent || b.lastAt - a.lastAt);
  else if (sort === "orders") out.sort((a, b) => b.count - a.count || b.spent - a.spent);
  else if (sort === "name") out.sort((a, b) => (a.name || "~").localeCompare(b.name || "~"));
  else out.sort((a, b) => b.lastAt - a.lastAt);
  return out;
}
