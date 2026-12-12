/**
 * Cart recovery funnel (no DB imports, unit-testable).
 *
 *   Added to cart → Can be reached → Reminded → Came back (clicked) → Ordered
 *
 * Per channel (browser notification / WhatsApp / email): how many carts it could reach, how many
 * got a reminder, how many came back through it, and how many orders it brought back.
 * An order counts for a channel when the shopper clicked that channel's reminder before ordering.
 */

export const FUNNEL_CHANNELS = [
  { key: "push", label: "Phone notification" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "email", label: "Email" },
];

const realEmail = (e) => {
  const s = String(e || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/.test(s) && !s.startsWith("guest+") && !/@example\./.test(s);
};

const ts = (d) => (d ? new Date(d).getTime() : 0);

/** Which channels can reach this cart. */
export function cartReach(cart) {
  return {
    push: Boolean(cart?.push?.endpoint),
    whatsapp: Boolean(cart?.customer?.phoneValid) || String(cart?.customer?.phone || "").replace(/\D/g, "").length >= 11,
    email: realEmail(cart?.customer?.email),
  };
}

/** @param {object[]} carts lean CartSession docs (with items ever added) */
export function buildCartFunnel(carts) {
  const ch = Object.fromEntries(FUNNEL_CHANNELS.map((c) => [c.key, { reachable: 0, reminded: 0, clicked: 0, ordered: 0 }]));
  const totals = { added: 0, reachable: 0, reminded: 0, clicked: 0, ordered: 0, orderedAfterReminder: 0, value: 0, recoveredValue: 0 };

  for (const cart of carts || []) {
    const ordered = cart.status === "recovered";
    if (!(Number(cart.itemCount) > 0) && !ordered) continue;
    totals.added += 1;
    // A placed order empties the cart, so use the order's own total once it's recovered.
    const worth = ordered && Number(cart.orderTotal) > 0 ? Number(cart.orderTotal) : Number(cart.subtotal) || 0;
    totals.value += worth;

    const reach = cartReach(cart);
    if (reach.push || reach.whatsapp || reach.email) totals.reachable += 1;

    const log = Array.isArray(cart.reminders) ? cart.reminders : [];
    const sentBy = new Set(log.filter((r) => r.status === "sent").map((r) => r.channel));
    const clickedBy = new Set(log.filter((r) => r.status === "clicked").map((r) => r.channel));
    const orderedAt = ts(cart.recoveredAt);
    // Channels whose reminder was clicked before the order.
    const broughtBack = new Set(
      log.filter((r) => r.status === "clicked" && (!orderedAt || ts(r.sentAt) <= orderedAt)).map((r) => r.channel)
    );

    if (sentBy.size) totals.reminded += 1;
    if (clickedBy.size) totals.clicked += 1;
    if (ordered) {
      totals.ordered += 1;
      totals.recoveredValue += worth;
      const remindedBeforeOrder = log.some((r) => r.status === "sent" && (!orderedAt || ts(r.sentAt) <= orderedAt));
      if (remindedBeforeOrder) totals.orderedAfterReminder += 1;
    }

    for (const { key } of FUNNEL_CHANNELS) {
      if (reach[key]) ch[key].reachable += 1;
      if (sentBy.has(key)) ch[key].reminded += 1;
      if (clickedBy.has(key)) ch[key].clicked += 1;
      if (ordered && broughtBack.has(key)) ch[key].ordered += 1;
    }
  }

  totals.value = Math.round(totals.value);
  totals.recoveredValue = Math.round(totals.recoveredValue);
  return {
    totals,
    channels: FUNNEL_CHANNELS.map((c) => ({ ...c, ...ch[c.key] })),
  };
}
