/**
 * GET /api/dashboard/smart?range=… — the "smart" half of the dashboard:
 *  - actions:  today's to-do counts with deep links (confirm, stuck parcels, carts, reviews)
 *  - funnel:   visitors → carts → reached checkout → orders → delivered (same period)
 *  - map:      orders per city with coordinates + delivery / return mix
 *  - heatmap:  orders by weekday × hour (Pakistan time)
 *  - repeat:   share of period orders from customers who ordered before
 * Kept separate from /api/dashboard so the core KPIs never wait on (or break from) this.
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { hasCapability } from "@/lib/permissions";
import { resolveDashboardRange } from "@/lib/dashboardRanges";
import { karachiDayKey } from "@/lib/karachiDay";
import { withoutDemo } from "@/lib/orderDemoFilter";
import { cityCoords, cityKey } from "@/lib/pkGeo";
import CartSession from "@/lib/models/CartSession.model";
import DailyVisitor from "@/lib/models/DailyVisitor.model";
import Order from "@/lib/models/Order.model";

export const dynamic = "force-dynamic";

const TZ = "Asia/Karachi";
const VOID = new Set(["cancelled", "returned", "refunded"]);
const STUCK_SHIPPED_DAYS = 10;

const total = (o) => Number(o?.pricing?.total ?? o?.total ?? 0) || 0;
const phoneDigits = (o) => {
  const d = String(o?.customer?.phone || o?.shippingAddress?.phone || "").replace(/\D/g, "");
  if (d.length < 10) return "";
  return d.slice(-10); // 3XXXXXXXXX — same person whether typed 03…, 92…, +92…
};
const titleCity = (raw) =>
  String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const WEEKDAY = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
const fmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", hour: "numeric", hour12: false });
function weekdayHour(date) {
  let wd = 0;
  let h = 0;
  for (const p of fmt.formatToParts(new Date(date))) {
    if (p.type === "weekday") wd = WEEKDAY[p.value] ?? 0;
    if (p.type === "hour") h = Number(p.value) % 24;
  }
  return [wd, h];
}

export async function GET(request) {
  try {
    const user = getRequestUser(request);
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    await dbConnect();

    const { searchParams } = new URL(request.url);
    const range = resolveDashboardRange(searchParams.get("range") || "last30", searchParams.get("from"), searchParams.get("to"));
    const created = {};
    if (range.from) created.$gte = range.from;
    if (range.to) created.$lte = range.to;
    const hasRange = Boolean(range.from || range.to);
    const now = new Date();
    const stuckBefore = new Date(now.getTime() - STUCK_SHIPPED_DAYS * 86_400_000);
    const todayKey = karachiDayKey(now);
    const fromKey = range.from ? karachiDayKey(range.from) : null;
    const toKey = range.to ? karachiDayKey(range.to) : todayKey;
    const visitorFilter = fromKey ? { dayKey: { $gte: fromKey, $lte: toKey } } : { dayKey: { $lte: toKey } };
    const phonePresent = {
      $or: [
        { "customer.phone": { $exists: true, $nin: [null, ""] } },
        { "shippingAddress.phone": { $exists: true, $nin: [null, ""] } },
      ],
    };
    const canOrders = hasCapability(user, "canManageOrders") || hasCapability(user, "canViewOrders");

    const [
      orders,
      pendingConfirm,
      stuckShipped,
      reviewDue,
      cartsToFollow,
      visitorRows,
      cartsInPeriod,
      checkoutCarts,
      recoveredCarts,
      abandonedAgg,
    ] = await Promise.all([
      Order.find(withoutDemo(hasRange ? { createdAt: created } : {}))
        .select("createdAt orderStatus pricing.total total shippingAddress.city shippingAddress.phone customer.phone")
        .lean(),
      Order.countDocuments(withoutDemo({ orderStatus: "pending" })),
      Order.countDocuments(
        withoutDemo({
          orderStatus: "shipped",
          $or: [{ shippedAt: { $lt: stuckBefore } }, { shippedAt: null, createdAt: { $lt: stuckBefore } }],
        })
      ),
      Order.countDocuments(
        withoutDemo({
          orderStatus: "delivered",
          updatedAt: { $gte: new Date(now.getTime() - 45 * 86_400_000) },
          reviewRequestedAt: null,
        })
      ),
      CartSession.countDocuments({
        status: "abandoned",
        itemCount: { $gt: 0 },
        "reminders.channel": { $ne: "whatsapp" },
        ...phonePresent,
      }),
      DailyVisitor.aggregate([{ $match: visitorFilter }, { $group: { _id: null, n: { $sum: 1 } } }]),
      CartSession.countDocuments({ ...(hasRange ? { createdAt: created } : {}), $or: [{ itemCount: { $gt: 0 } }, { status: "recovered" }] }),
      CartSession.countDocuments({
        ...(hasRange ? { createdAt: created } : {}),
        checkoutStage: { $in: ["checkout_details", "checkout_payment", "checkout_confirm"] },
      }),
      CartSession.countDocuments({ ...(hasRange ? { createdAt: created } : {}), status: "recovered" }),
      CartSession.aggregate([
        { $match: { status: "abandoned", itemCount: { $gt: 0 } } },
        { $group: { _id: null, value: { $sum: "$subtotal" }, n: { $sum: 1 } } },
      ]),
    ]);

    // ── Map + heatmap + delivered ───────────────────────────────────────
    const cities = new Map();
    const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
    let booked = 0;
    let delivered = 0;
    for (const o of orders) {
      if (VOID.has(o.orderStatus) && o.orderStatus !== "returned") continue;
      const isReturned = o.orderStatus === "returned";
      if (!isReturned) {
        booked += 1;
        const [wd, h] = weekdayHour(o.createdAt);
        heat[wd][h] += 1;
      }
      if (o.orderStatus === "delivered") delivered += 1;
      const key = cityKey(o.shippingAddress?.city) || "unknown";
      const row = cities.get(key) || {
        key,
        city: titleCity(o.shippingAddress?.city) || "Unknown",
        orders: 0,
        booked: 0,
        delivered: 0,
        returned: 0,
      };
      if (!isReturned) {
        row.orders += 1;
        row.booked += total(o);
      }
      if (o.orderStatus === "delivered") row.delivered += 1;
      if (isReturned) row.returned += 1;
      cities.set(key, row);
    }
    const cityRows = [...cities.values()]
      .filter((r) => r.orders > 0 || r.returned > 0)
      .map((r) => {
        const c = cityCoords(r.city);
        const settled = r.delivered + r.returned;
        return {
          city: r.city,
          orders: r.orders,
          booked: Math.round(r.booked),
          delivered: r.delivered,
          returned: r.returned,
          successRate: settled >= 2 ? Math.round((r.delivered / settled) * 100) : null,
          lat: c ? c[0] : null,
          lng: c ? c[1] : null,
        };
      })
      .sort((a, b) => b.orders - a.orders);

    // ── Repeat customers ────────────────────────────────────────────────
    const periodPhones = new Map(); // phone → first order time in period
    for (const o of orders) {
      if (VOID.has(o.orderStatus)) continue;
      const p = phoneDigits(o);
      if (!p) continue;
      const t = new Date(o.createdAt).getTime();
      if (!periodPhones.has(p) || t < periodPhones.get(p)) periodPhones.set(p, t);
    }
    let repeatOrders = 0;
    let identified = 0;
    if (periodPhones.size) {
      const before = range.from || null;
      const tails = [...periodPhones.keys()];
      const priorRows = before
        ? await Order.find(
            withoutDemo({
              createdAt: { $lt: before },
              $or: [
                { "customer.phone": { $regex: `(${tails.map((t) => t.slice(-10)).join("|")})$` } },
                { "shippingAddress.phone": { $regex: `(${tails.map((t) => t.slice(-10)).join("|")})$` } },
              ],
            })
          )
            .select("customer.phone shippingAddress.phone")
            .limit(5000)
            .lean()
        : [];
      const seenBefore = new Set(priorRows.map(phoneDigits).filter(Boolean));
      const countInPeriod = new Map();
      for (const o of orders) {
        if (VOID.has(o.orderStatus)) continue;
        const p = phoneDigits(o);
        if (!p) continue;
        identified += 1;
        const n = (countInPeriod.get(p) || 0) + 1;
        countInPeriod.set(p, n);
        if (seenBefore.has(p) || n > 1) repeatOrders += 1;
      }
    }

    const visitors = visitorRows?.[0]?.n || 0;
    const funnel = [
      { key: "visitors", label: "Visitors", value: visitors },
      { key: "carts", label: "Added to cart", value: cartsInPeriod },
      { key: "checkout", label: "Reached checkout", value: checkoutCarts },
      { key: "orders", label: "Ordered", value: booked },
      { key: "delivered", label: "Delivered", value: delivered },
    ];

    return NextResponse.json({
      success: true,
      data: {
        range: { id: range.id, label: range.label },
        actions: canOrders
          ? [
              { key: "confirm", label: "Orders to confirm", count: pendingConfirm, href: "/orders?status=pending", tone: "warn", hint: "Call / WhatsApp to confirm, then dispatch" },
              { key: "stuck", label: `Shipped over ${STUCK_SHIPPED_DAYS} days`, count: stuckShipped, href: "/orders?status=shipped", tone: "alert", hint: "Check courier — mark delivered or returned" },
              { key: "carts", label: "Carts to WhatsApp", count: cartsToFollow, href: "/abandoned-carts", tone: "good", hint: "Shoppers with a phone, not messaged yet" },
              { key: "reviews", label: "Ask for reviews", count: reviewDue, href: "/orders?view=reviewDue", tone: "info", hint: "Delivered orders — send the review link" },
            ]
          : [],
        funnel,
        carts: {
          recovered: recoveredCarts,
          abandonedOpen: abandonedAgg?.[0]?.n || 0,
          abandonedValue: Math.round(abandonedAgg?.[0]?.value || 0),
        },
        map: {
          cities: cityRows.slice(0, 80),
          unmapped: cityRows.filter((r) => r.lat == null).slice(0, 12).map((r) => ({ city: r.city, orders: r.orders })),
          totalOrders: booked,
        },
        heatmap: heat,
        repeat: {
          repeatOrders,
          identifiedOrders: identified,
          rate: identified ? Math.round((repeatOrders / identified) * 1000) / 10 : null,
        },
      },
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}
