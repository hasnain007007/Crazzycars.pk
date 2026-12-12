/**
 * GET /api/dashboard/place?city=<key>|province=<PB|SD|…>&range=… — the detail behind one
 * city or province on the dashboard map: totals, delivery outcome, daily orders, best
 * sellers there and the latest orders. Rupee fields only for canViewFinancials.
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { hasCapability } from "@/lib/permissions";
import { resolveDashboardRange } from "@/lib/dashboardRanges";
import { karachiDayKey, shiftDayKey } from "@/lib/karachiDay";
import { withoutDemo } from "@/lib/orderDemoFilter";
import { cityCoords, cityKey } from "@/lib/pkGeo";
import { PK_PROVINCES, provinceAt } from "@/lib/pkProvinces";
import { orderGrandTotal } from "@/lib/orderFormat";
import Order from "@/lib/models/Order.model";

export const dynamic = "force-dynamic";

const VOID = new Set(["cancelled", "returned", "refunded"]);
const titleCity = (raw) =>
  String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export async function GET(request) {
  try {
    const user = getRequestUser(request);
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    const canMoney = hasCapability(user, "canViewFinancials");
    await dbConnect();

    const { searchParams } = new URL(request.url);
    const wantCity = cityKey(searchParams.get("city") || "");
    const wantProvince = String(searchParams.get("province") || "").toUpperCase();
    const province = PK_PROVINCES.find((p) => p.id === wantProvince) || null;
    if (!wantCity && !province) {
      return NextResponse.json({ success: false, error: "Pick a city or province." }, { status: 400 });
    }
    const range = resolveDashboardRange(searchParams.get("range") || "last30", searchParams.get("from"), searchParams.get("to"));
    const created = {};
    if (range.from) created.$gte = range.from;
    if (range.to) created.$lte = range.to;

    const all = await Order.find(withoutDemo(range.from || range.to ? { createdAt: created } : {}))
      .select(
        "_id orderNumber createdAt orderStatus paymentStatus pricing.total total customer.name shippingAddress.city items.productId items.name items.quantity items.unitPrice"
      )
      .sort({ createdAt: -1 })
      .lean();

    const inPlace = (o) => {
      const raw = o.shippingAddress?.city;
      if (wantCity) return cityKey(raw) === wantCity;
      const c = cityCoords(raw);
      return Boolean(c && provinceAt(c[0], c[1]) === province.id);
    };

    let allBooked = 0;
    for (const o of all) if (!VOID.has(o.orderStatus)) allBooked += 1;

    const rows = all.filter(inPlace);
    let orders = 0;
    let sales = 0;
    let delivered = 0;
    let returned = 0;
    let cancelled = 0;
    let shipped = 0;
    let pending = 0;
    const byDay = new Map();
    const products = new Map();
    const cities = new Map();
    let displayName = "";
    for (const o of rows) {
      const st = o.orderStatus;
      if (st === "delivered") delivered += 1;
      if (st === "returned") returned += 1;
      if (st === "cancelled" || st === "refunded") cancelled += 1;
      if (st === "shipped") shipped += 1;
      if (["pending", "confirmed", "processing", "packed"].includes(st)) pending += 1;
      if (!displayName && o.shippingAddress?.city) displayName = titleCity(o.shippingAddress.city);
      if (VOID.has(st)) continue;
      orders += 1;
      const total = orderGrandTotal(o);
      sales += total;
      const day = karachiDayKey(new Date(o.createdAt));
      byDay.set(day, (byDay.get(day) || 0) + 1);
      const cName = titleCity(o.shippingAddress?.city) || "Unknown";
      const cRow = cities.get(cityKey(cName)) || { city: cName, orders: 0 };
      cRow.orders += 1;
      cities.set(cityKey(cName), cRow);
      for (const it of o.items || []) {
        const k = String(it.productId || it.name || "");
        if (!k) continue;
        const row = products.get(k) || { id: it.productId ? String(it.productId) : "", name: it.name || "Item", units: 0, revenue: 0 };
        const q = Math.max(0, Number(it.quantity) || 0);
        row.units += q;
        row.revenue += q * Math.max(0, Number(it.unitPrice) || 0);
        products.set(k, row);
      }
    }

    // Daily orders across the window (zeros included) for the small trend line.
    const toKey = range.to ? karachiDayKey(range.to) : karachiDayKey(new Date());
    const fromKey = range.from ? karachiDayKey(range.from) : shiftDayKey(toKey, -29);
    const days = [];
    for (let k = fromKey; k <= toKey && days.length < 120; k = shiftDayKey(k, 1)) days.push({ date: k, orders: byDay.get(k) || 0 });

    const settled = delivered + returned;
    const data = {
      kind: wantCity ? "city" : "province",
      name: wantCity ? displayName || titleCity(wantCity) : province.name,
      province: wantCity
        ? (() => {
            const c = cityCoords(wantCity);
            const id = c ? provinceAt(c[0], c[1]) : null;
            return PK_PROVINCES.find((p) => p.id === id)?.name || null;
          })()
        : null,
      orders,
      share: allBooked ? Math.round((orders / allBooked) * 1000) / 10 : 0,
      delivered,
      returned,
      cancelled,
      shipped,
      open: pending,
      successRate: settled ? Math.round((delivered / settled) * 1000) / 10 : null,
      days,
      topProducts: [...products.values()]
        .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
        .slice(0, 5)
        .map((p) => (canMoney ? { ...p, revenue: Math.round(p.revenue) } : { id: p.id, name: p.name, units: p.units })),
      topCities: wantCity
        ? []
        : [...cities.values()].sort((a, b) => b.orders - a.orders).slice(0, 6),
      recent: rows.slice(0, 6).map((o) => ({
        id: String(o._id),
        orderNumber: o.orderNumber,
        customerName: o.customer?.name || "Guest",
        city: titleCity(o.shippingAddress?.city),
        status: o.orderStatus,
        paymentStatus: o.paymentStatus || "",
        date: o.createdAt,
        ...(canMoney ? { total: orderGrandTotal(o) } : {}),
      })),
      ...(canMoney ? { sales: Math.round(sales), avgOrder: orders ? Math.round(sales / orders) : 0 } : {}),
    };
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}
