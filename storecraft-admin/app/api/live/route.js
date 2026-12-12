import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { hasCapability } from "@/lib/permissions";
import { karachiDayBounds, karachiDayKey } from "@/lib/karachiDay";
import { isVoidOrder, orderTotal } from "@/lib/dashboardMetrics";
import { withoutDemo } from "@/lib/orderDemoFilter";
import { cityCoords, cityKey } from "@/lib/pkGeo";
import Order from "@/lib/models/Order.model";
import CartSession from "@/lib/models/CartSession.model";
import DailyVisitor from "@/lib/models/DailyVisitor.model";

export const dynamic = "force-dynamic";

/** "Right now" for carts and purchases, like Shopify's live view. */
const BEHAVIOUR_WINDOW_MS = 10 * 60_000;

const titleCity = (raw) =>
  String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Today's numbers for Admin › Live view: sales, orders, sessions, conversion, what carts
 * are doing in the last 10 minutes, and where today's orders came from.
 * Live visitors themselves come from /api/presence (shared 15 s poll).
 */
export async function GET(request) {
  try {
    const user = getRequestUser(request);
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    await dbConnect();

    const canMoney = hasCapability(user, "canViewFinancials");
    const canOrders = hasCapability(user, "canManageOrders") || hasCapability(user, "canViewOrders");
    const now = new Date();
    const todayKey = karachiDayKey(now);
    const { start, end } = karachiDayBounds(todayKey);
    const since = new Date(now.getTime() - BEHAVIOUR_WINDOW_MS);
    const cartBase = { status: "active", itemCount: { $gt: 0 }, lastActivityAt: { $gte: since } };

    const [orders, sessions, activeCarts, checkingOut, purchased] = await Promise.all([
      Order.find(withoutDemo({ createdAt: { $gte: start, $lte: end } }))
        .select("orderNumber createdAt orderStatus pricing.total total items.name items.quantity shippingAddress.city")
        .sort({ createdAt: -1 })
        .lean(),
      DailyVisitor.countDocuments({ dayKey: todayKey }),
      CartSession.countDocuments(cartBase),
      CartSession.countDocuments({ ...cartBase, checkoutStage: { $regex: /^checkout_/ } }),
      Order.countDocuments(withoutDemo({ createdAt: { $gte: since } })),
    ]);

    const live = orders.filter((o) => !isVoidOrder(o));
    const sales = live.reduce((a, o) => a + orderTotal(o), 0);

    const byCity = new Map();
    const products = new Map();
    for (const o of live) {
      const name = titleCity(o.shippingAddress?.city);
      const key = cityKey(name);
      if (key) {
        const row = byCity.get(key) || { city: name, coords: cityCoords(name), orders: 0, sales: 0 };
        row.orders += 1;
        row.sales += orderTotal(o);
        byCity.set(key, row);
      }
      for (const it of o.items || []) {
        const n = String(it.name || "").trim();
        if (n) products.set(n, (products.get(n) || 0) + (Number(it.quantity) || 1));
      }
    }

    const data = {
      updatedAt: now.toISOString(),
      financialsHidden: !canMoney,
      sales: canMoney ? Math.round(sales) : null,
      orders: live.length,
      avgOrder: canMoney && live.length ? Math.round(sales / live.length) : null,
      sessions,
      conversionRate: sessions > 0 ? Math.round((live.length / sessions) * 1000) / 10 : null,
      behaviour: { activeCarts, checkingOut, purchased, windowMinutes: BEHAVIOUR_WINDOW_MS / 60_000 },
      orderCities: [...byCity.values()]
        .sort((a, b) => b.orders - a.orders)
        .map(({ sales: s, ...r }) => (canMoney ? { ...r, sales: Math.round(s) } : r)),
      topProducts: [...products.entries()]
        .map(([name, units]) => ({ name, units }))
        .sort((a, b) => b.units - a.units)
        .slice(0, 5),
      recentOrders: canOrders
        ? live.slice(0, 6).map((o) => ({
            id: String(o._id),
            number: o.orderNumber,
            city: titleCity(o.shippingAddress?.city),
            items: (o.items || []).reduce((a, it) => a + (Number(it.quantity) || 1), 0),
            firstItem: o.items?.[0]?.name || "",
            total: canMoney ? Math.round(orderTotal(o)) : null,
            createdAt: o.createdAt,
          }))
        : [],
    };
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed." }, { status: 500 });
  }
}
