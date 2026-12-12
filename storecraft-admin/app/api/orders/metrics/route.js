import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { hasCapability } from "@/lib/permissions";
import { karachiDayBounds, karachiDayKey, shiftDayKey } from "@/lib/karachiDay";
import { withoutDemo } from "@/lib/orderDemoFilter";
import Order from "@/lib/models/Order.model";

export const dynamic = "force-dynamic";

const HOUR = 3_600_000;

/** today | yesterday | 7d | 30d → { from, to, prevFrom, prevTo, hourly } in Karachi days. */
function resolveRange(range, now = new Date()) {
  const today = karachiDayKey(now);
  if (range === "yesterday") {
    const y = shiftDayKey(today, -1);
    const cur = karachiDayBounds(y);
    const prev = karachiDayBounds(shiftDayKey(today, -2));
    return { from: cur.start, to: cur.end, prevFrom: prev.start, prevTo: prev.end, hourly: true, days: 1 };
  }
  if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    const from = karachiDayBounds(shiftDayKey(today, -(days - 1))).start;
    const prevFrom = karachiDayBounds(shiftDayKey(today, -(2 * days - 1))).start;
    return { from, to: now, prevFrom, prevTo: new Date(from.getTime() - 1), hourly: false, days };
  }
  const cur = karachiDayBounds(today);
  // Today so far vs yesterday up to the same time.
  return { from: cur.start, to: now, prevFrom: new Date(cur.start - 86_400_000), prevTo: new Date(now - 86_400_000), hourly: true, days: 1 };
}

/** Bucket index for a date: hour of the Karachi day, or day number in the range. */
function bucketOf(date, r) {
  const t = new Date(date).getTime() - r.from.getTime();
  return r.hourly ? Math.floor(t / HOUR) : Math.floor(t / (24 * HOUR));
}

function series(dates, r) {
  const n = r.hourly ? 24 : r.days;
  const out = Array.from({ length: n }, () => 0);
  for (const d of dates) {
    const i = bucketOf(d.at, r);
    if (i >= 0 && i < n) out[i] += d.n ?? 1;
  }
  return out;
}

const inRange = (from, to) => ({ $gte: from, $lte: to });
/** Returned in the window: by the status-history entry, else by last update. */
const returnedIn = (from, to) => ({
  orderStatus: "returned",
  $or: [
    { statusHistory: { $elemMatch: { status: "returned", changedAt: inRange(from, to) } } },
    { "statusHistory.status": { $ne: "returned" }, updatedAt: inRange(from, to) },
  ],
});
const returnDate = (o, from, to) => {
  const h = (o.statusHistory || []).find((x) => x.status === "returned" && x.changedAt >= from && x.changedAt <= to);
  return h ? h.changedAt : o.updatedAt;
};

/**
 * Orders › metrics bar (like Shopify's): orders, items ordered, returns, sent out, delivered,
 * and the average time from order to sending, for a range, with a trend line and the
 * previous period's total. Counts only, so staff see it too.
 */
export async function GET(request) {
  try {
    const user = getRequestUser(request);
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    if (!hasCapability(user, "canManageOrders") && !hasCapability(user, "canViewOrders")) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }
    await dbConnect();

    const range = new URL(request.url).searchParams.get("range") || "today";
    const r = resolveRange(range);
    const { from, to, prevFrom, prevTo } = r;

    const [created, shipped, delivered, returned, prevCreated, prevShipped, prevDelivered, prevReturned] = await Promise.all([
      Order.find(withoutDemo({ createdAt: inRange(from, to) }))
        .select("createdAt items.quantity")
        .lean(),
      Order.find(withoutDemo({ shippedAt: inRange(from, to) }))
        .select("createdAt shippedAt")
        .lean(),
      Order.find(withoutDemo({ deliveredAt: inRange(from, to) }))
        .select("deliveredAt")
        .lean(),
      Order.find(withoutDemo(returnedIn(from, to)))
        .select("updatedAt statusHistory.status statusHistory.changedAt")
        .lean(),
      Order.find(withoutDemo({ createdAt: inRange(prevFrom, prevTo) }))
        .select("items.quantity")
        .lean(),
      Order.find(withoutDemo({ shippedAt: inRange(prevFrom, prevTo) }))
        .select("createdAt shippedAt")
        .lean(),
      Order.countDocuments(withoutDemo({ deliveredAt: inRange(prevFrom, prevTo) })),
      Order.countDocuments(withoutDemo(returnedIn(prevFrom, prevTo))),
    ]);

    const qty = (o) => (o.items || []).reduce((a, i) => a + (Number(i.quantity) || 0), 0);
    const avgHours = (rows) => {
      const waits = rows.map((o) => (new Date(o.shippedAt) - new Date(o.createdAt)) / HOUR).filter((h) => h >= 0);
      return waits.length ? Math.round((waits.reduce((a, b) => a + b, 0) / waits.length) * 10) / 10 : null;
    };

    return NextResponse.json({
      success: true,
      data: {
        range,
        hourly: r.hourly,
        from,
        to,
        metrics: {
          orders: {
            value: created.length,
            prev: prevCreated.length,
            series: series(created.map((o) => ({ at: o.createdAt })), r),
          },
          items: {
            value: created.reduce((a, o) => a + qty(o), 0),
            prev: prevCreated.reduce((a, o) => a + qty(o), 0),
            series: series(created.map((o) => ({ at: o.createdAt, n: qty(o) })), r),
          },
          returns: {
            value: returned.length,
            prev: prevReturned,
            series: series(returned.map((o) => ({ at: returnDate(o, from, to) })), r),
          },
          sent: {
            value: shipped.length,
            prev: prevShipped.length,
            series: series(shipped.map((o) => ({ at: o.shippedAt })), r),
          },
          delivered: {
            value: delivered.length,
            prev: prevDelivered,
            series: series(delivered.map((o) => ({ at: o.deliveredAt })), r),
          },
          timeToSend: {
            hours: avgHours(shipped),
            prevHours: avgHours(prevShipped),
          },
        },
      },
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed." }, { status: 500 });
  }
}
