/**
 * GET /api/customers/buyers — everyone who bought (website orders + shop invoices), one row per person.
 * ?segment=all|returning|one|new|lapsed &sort=recent|spent|orders|name &search= &page= &limit= &format=csv
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Order from "@/lib/models/Order.model";
import Invoice from "@/lib/models/Invoice.model";
import { NOT_DEMO } from "@/lib/orderDemoFilter";
import {
  BUYER_SEGMENTS,
  BUYER_SORTS,
  buyerSegment,
  buyerStats,
  groupBuyers,
  saleFromDoc,
  searchBuyers,
  sortBuyers,
} from "@/lib/customerBuyers";
import { csvDate, csvResponse } from "@/lib/csvExport";

export const dynamic = "force-dynamic";

const ORDER_FIELDS =
  "orderNumber customer.name customer.email customer.phone customer.customerId shippingAddress.name shippingAddress.phone shippingAddress.email shippingAddress.city pricing.total total orderStatus createdAt";
const INVOICE_FIELDS = "invoiceNumber customer customerId billingAddress.city pricing.total createdAt";

export async function GET(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;
    await dbConnect();

    const sp = new URL(request.url).searchParams;
    const segment = BUYER_SEGMENTS.includes(sp.get("segment")) ? sp.get("segment") : "all";
    const sort = BUYER_SORTS.includes(sp.get("sort")) ? sp.get("sort") : "recent";
    const search = String(sp.get("search") || "").trim().slice(0, 80);
    const page = Math.max(1, parseInt(sp.get("page"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(sp.get("limit"), 10) || 25));

    const [orders, invoices] = await Promise.all([
      Order.find(NOT_DEMO).select(ORDER_FIELDS).sort({ createdAt: -1 }).limit(50000).lean(),
      // Invoices already turned into an order are counted once, as that order.
      Invoice.find({ $or: [{ orderId: null }, { orderId: { $exists: false } }] })
        .select(INVOICE_FIELDS)
        .limit(50000)
        .lean(),
    ]);

    const now = Date.now();
    const all = groupBuyers([
      ...orders.map((o) => saleFromDoc(o, "order")),
      ...invoices.map((i) => saleFromDoc(i, "invoice")),
    ]);
    const stats = buyerStats(all, now);
    const rows = sortBuyers(
      searchBuyers(
        all.filter((b) => buyerSegment(b, segment, now)),
        search
      ),
      sort
    );

    if (sp.get("format") === "csv") {
      const headers = ["Name", "Phone", "Email", "City", "Orders", "Shop invoices", "Spent", "Average order", "First order", "Last order", "Last order number"];
      return csvResponse(
        "customers",
        headers,
        rows.map((b) => ({
          Name: b.name,
          Phone: b.phone,
          Email: b.email,
          City: b.city,
          Orders: b.orders,
          "Shop invoices": b.invoices,
          Spent: b.spent,
          "Average order": b.avg,
          "First order": csvDate(b.firstAt),
          "Last order": csvDate(b.lastAt),
          "Last order number": b.lastNumber,
        }))
      );
    }

    const total = rows.length;
    const start = (page - 1) * limit;
    return NextResponse.json({
      success: true,
      buyers: rows.slice(start, start + limit).map((b) => ({
        key: b.key,
        name: b.name,
        phone: b.phone,
        phoneKey: b.phoneKey,
        email: b.email,
        city: b.city,
        customerId: b.customerId,
        orders: b.orders,
        invoices: b.invoices,
        count: b.count,
        spent: b.spent,
        avg: b.avg,
        firstAt: b.firstAt ? new Date(b.firstAt).toISOString() : null,
        lastAt: b.lastAt ? new Date(b.lastAt).toISOString() : null,
        lastKind: b.lastKind,
        lastId: b.lastId,
        lastNumber: b.lastNumber,
      })),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      stats,
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Could not load customers." }, { status: 500 });
  }
}
