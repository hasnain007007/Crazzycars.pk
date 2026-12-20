/**
 * Orders list with filters, pagination, and summary stats.
 * POST creates an admin invoice / walk-in sale.
 */
import { NextResponse } from "next/server";
import { sendAdminPurchaseToGa4 } from "@/lib/ga4MeasurementProtocol";
import mongoose from "mongoose";
import { logActivity } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import { hasCapability } from "@/lib/permissions";
import { allocateOrderNumber } from "@/lib/orderNumber";
import Order from "@/lib/models/Order.model";
import Product from "@/lib/models/Product.model";
import { orderGrandTotal } from "@/lib/orderFormat";
import { roundRupees } from "@/lib/currency";
import { syncStockAlertForProduct } from "@/lib/productMutations";
import { isCustomerWaCancelled } from "@/lib/orderUi";
import { dispatchOrderLifecycleEmails, sendTemplatedCustomerEmail } from "@/lib/customerLifecycleEmail";
import { sendAdminOrderNotification } from "@/lib/email";
import {
  buildOrderSearchOr,
  looksLikeProductTitleSearch,
  looksLikeTrackingId,
  productTitleTokens,
} from "@/lib/orderSearch";
import { orderOriginLabel, originFilterToMongo, serializeAttribution } from "@/lib/orderOrigin";
import { serializeCustomerNetwork } from "@/lib/customerIpDisplay";
import { withoutDemo } from "@/lib/orderDemoFilter";
import { awaitingBookingAdvanceMongoFilter } from "@/lib/codAdvanceGate";
import { orderPipelineFilters } from "@/lib/orderPipeline";
import { karachiDayBounds, karachiDayKey } from "@/lib/karachiDay";

const PAYMENT_METHODS = new Set([
  "cod",
  "jazzcash",
  "easypaisa",
  "bankTransfer",
  "hbl",
  "meezan",
  "ubl",
]);

const PAYMENT_STATUSES = new Set(["unpaid", "paid", "partial", "failed", "refunded"]);

function requestIp(request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
}

function productImageFromDoc(p) {
  const imgs = p?.media?.images;
  if (Array.isArray(imgs) && imgs.length) {
    const first = imgs[0];
    return typeof first === "string" ? first : first?.url || first?.secure_url || "";
  }
  return "";
}

function unitPriceFromProduct(p) {
  const sale = Number(p?.pricing?.salePrice);
  const regular = Number(p?.pricing?.regularPrice);
  if (Number.isFinite(sale) && sale > 0) return sale;
  if (Number.isFinite(regular) && regular >= 0) return regular;
  return 0;
}

/** Asia/Karachi calendar day bounds (orders are placed and reported in PKT). */
function karachiStartOfDay(d) {
  return karachiDayBounds(karachiDayKey(d)).start;
}

function karachiEndOfDay(d) {
  return karachiDayBounds(karachiDayKey(d)).end;
}

export async function GET(request) {
  try {
    const listUser = getRequestUser(request);
    if (!listUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    await dbConnect();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit"), 10) || 20));
    const search = (searchParams.get("search") || "").trim();
    const status = (searchParams.get("status") || "").trim();
    const paymentStatus = (searchParams.get("paymentStatus") || "").trim();
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const trackingLookup = looksLikeTrackingId(search);
    const productTitleLookup = looksLikeProductTitleSearch(search);
    // Product title + tracking searches must show every status (delivered, pending, returned…).
    const crossStatusLookup = trackingLookup || productTitleLookup;

    const filter = {};
    // Tracking / CN / product-title lookups must not be hidden by status tabs.
    if (!crossStatusLookup) {
      if (status && status !== "all") filter.orderStatus = status;
      if (paymentStatus && paymentStatus !== "all") filter.paymentStatus = paymentStatus;
    }

    if (!crossStatusLookup && (from || to)) {
      filter.createdAt = {};
      if (from) {
        const d = new Date(from);
        if (!Number.isNaN(d.getTime())) filter.createdAt.$gte = karachiStartOfDay(d);
      }
      if (to) {
        const d = new Date(to);
        if (!Number.isNaN(d.getTime())) filter.createdAt.$lte = karachiEndOfDay(d);
      }
    }

    const searchOr = buildOrderSearchOr(search);
    if (searchOr) {
      // Resolve catalogue products by title tokens so truncated / dash-variant
      // line-item names still return every order for that SKU (all statuses).
      if (productTitleLookup) {
        const tokens = productTitleTokens(search).slice(0, 6);
        if (tokens.length >= 3) {
          const productQuery = {
            $and: tokens.map((t) => ({
              name: new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
            })),
          };
          const matchedProducts = await Product.find(productQuery)
            .select("_id name articleNo")
            .limit(8)
            .lean();
          for (const p of matchedProducts) {
            searchOr.push({ "items.productId": p._id });
            const art = String(p.articleNo || "").trim();
            if (art) searchOr.push({ "items.articleNo": art });
          }
        }
      }
      filter.$or = searchOr;
    }

    const tag = (searchParams.get("tag") || "").trim();
    if (tag && !trackingLookup) {
      filter.tags = tag;
    }

    const view = (searchParams.get("view") || "").trim();
    const nowForView = new Date();
    const dayStartView = karachiStartOfDay(nowForView);
    const dayEndView = karachiEndOfDay(nowForView);
    const pipe = orderPipelineFilters(nowForView);
    const reviewDueFilter = pipe.reviewDue;
    // Needs Attention === stale rule (OR8): pending + unpaid + age >= 10 days
    const attentionCutoff = new Date(nowForView.getTime() - 10 * 86_400_000);
    const toShipFilter = pipe.toShip;
    const withCourierFilter = pipe.withCourier;
    const stuckFilter = pipe.stuck;
    const returnedRecentFilter = pipe.returned;
    /** Merge a view filter without clobbering search $or / $and already on `filter`. */
    const addClause = (clause) => {
      filter.$and = [...(filter.$and || []), clause];
    };

    if (!crossStatusLookup) {
      if (view === "unfulfilled") {
        filter.orderStatus = { $in: ["pending", "confirmed", "processing", "packed"] };
      } else if (view === "unpaid") {
        filter.paymentStatus = "unpaid";
        filter.orderStatus = { $nin: ["cancelled", "refunded"] };
      } else if (view === "needsAttention") {
        filter.orderStatus = "pending";
        filter.paymentStatus = "unpaid";
        filter.createdAt = { ...(filter.createdAt || {}), $lte: attentionCutoff };
      } else if (view === "today") {
        filter.createdAt = { $gte: dayStartView, $lte: dayEndView };
      } else if (view === "awaitingCustomer") {
        filter.codConfirmed = { $ne: true };
        filter.orderStatus = "pending";
      } else if (view === "advanceUnpaid") {
        Object.assign(filter, awaitingBookingAdvanceMongoFilter());
      } else if (view === "reviewDue") {
        Object.assign(filter, reviewDueFilter);
      } else if (view === "toShip") {
        addClause(toShipFilter);
      } else if (view === "withCourier") {
        addClause(withCourierFilter);
      } else if (view === "stuck") {
        addClause(stuckFilter);
      } else if (view === "returned") {
        addClause(returnedRecentFilter);
      }
    }

    const customerConfirm = (searchParams.get("customerConfirm") || "").trim().toLowerCase();
    if (!crossStatusLookup) {
      if (customerConfirm === "yes") {
        filter.codConfirmed = true;
      } else if (customerConfirm === "waiting") {
        filter.codConfirmed = { $ne: true };
        if (!filter.orderStatus) {
          filter.orderStatus = { $nin: ["cancelled", "refunded"] };
        }
      }
    }

    const originParam = (searchParams.get("origin") || "").trim();
    const originMongo = originFilterToMongo(originParam);
    if (originMongo && !crossStatusLookup) {
      filter.$and = [...(filter.$and || []), originMongo];
    }

    const productIdParam = (searchParams.get("productId") || "").trim();
    let productFilterMeta = null;
    if (productIdParam && mongoose.Types.ObjectId.isValid(productIdParam)) {
      const productOid = new mongoose.Types.ObjectId(productIdParam);
      const productDoc = await Product.findById(productOid).select("name articleNo").lean();
      const articleNo = String(productDoc?.articleNo || "").trim();
      filter.$and = [
        ...(filter.$and || []),
        articleNo
          ? {
              $or: [
                { "items.productId": productOid },
                { "items.articleNo": articleNo },
              ],
            }
          : { "items.productId": productOid },
      ];
      productFilterMeta = {
        id: productIdParam,
        name: productDoc?.name || "",
        articleNo,
      };
    }

    const includeDemo = searchParams.get("includeDemo") === "1";
    const live = (f) => (includeDemo ? f : withoutDemo(f));

    const skip = (page - 1) * limit;
    const now = new Date();
    const dayStart = karachiStartOfDay(now);
    const dayEnd = karachiEndOfDay(now);

    // Server-side sort so Date/Total sort applies across all pages, not just the loaded page
    const sortKey = (searchParams.get("sort") || "date").trim();
    const sortDir = (searchParams.get("dir") || "desc").trim() === "asc" ? 1 : -1;
    let sortSpec = { createdAt: -1 };
    if (sortKey === "date") {
      sortSpec = { createdAt: sortDir };
    } else if (sortKey === "total") {
      sortSpec = { "pricing.total": sortDir, createdAt: -1 };
    } else if (sortKey === "number") {
      sortSpec = { orderNumber: sortDir };
    } else if (sortKey === "customer") {
      sortSpec = { "customer.name": sortDir, createdAt: -1 };
    }

    const [
      items,
      total,
      totalOrders,
      pendingCount,
      processingCount,
      todayBookedOrders,
      pendingUnpaidOrders,
      viewUnfulfilled,
      viewUnpaid,
      viewNeedsAttention,
      viewToday,
      viewAwaitingCustomer,
      viewAdvanceUnpaid,
      viewReviewDue,
      deliveredCount,
      returnedCount,
      viewToShip,
      viewWithCourier,
      viewStuck,
      viewReturned,
    ] = await Promise.all([
      Order.find(live(filter))
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .populate("customer.customerId", "name email phone")
        .lean(),
      Order.countDocuments(live(filter)),
      Order.countDocuments(live({})),
      Order.countDocuments(live({ orderStatus: "pending" })),
      Order.countDocuments(live({ orderStatus: "processing" })),
      // Booked value today (PKT), excluding void orders — same rule as the dashboard's Today's Sales.
      Order.find(
        live({
          orderStatus: { $nin: ["cancelled", "returned", "refunded"] },
          createdAt: { $gte: dayStart, $lte: dayEnd },
        })
      )
        .select("pricing total")
        .lean(),
      Order.find(live({ orderStatus: "pending", paymentStatus: "unpaid" }))
        .select("pricing total")
        .lean(),
      Order.countDocuments(
        live({
          orderStatus: { $in: ["pending", "confirmed", "processing", "packed"] },
        })
      ),
      Order.countDocuments(
        live({
          paymentStatus: "unpaid",
          orderStatus: { $nin: ["cancelled", "refunded"] },
        })
      ),
      Order.countDocuments(
        live({
          orderStatus: "pending",
          paymentStatus: "unpaid",
          createdAt: { $lte: attentionCutoff },
        })
      ),
      Order.countDocuments(live({ createdAt: { $gte: dayStart, $lte: dayEnd } })),
      Order.countDocuments(
        live({
          orderStatus: "pending",
          codConfirmed: { $ne: true },
        })
      ),
      Order.countDocuments(live(awaitingBookingAdvanceMongoFilter())),
      Order.countDocuments(live(reviewDueFilter)),
      Order.countDocuments(live({ orderStatus: "delivered" })),
      Order.countDocuments(live({ orderStatus: "returned" })),
      Order.countDocuments(live(toShipFilter)),
      Order.countDocuments(live(withCourierFilter)),
      Order.countDocuments(live(stuckFilter)),
      Order.countDocuments(live(returnedRecentFilter)),
    ]);

    const courierSettled = deliveredCount + returnedCount;
    const deliveryRatio =
      courierSettled > 0 ? Math.round((deliveredCount / courierSettled) * 1000) / 10 : null;
    const returnRatio =
      courierSettled > 0 ? Math.round((returnedCount / courierSettled) * 1000) / 10 : null;
    let todayRevenue = 0;
    for (const o of todayBookedOrders) {
      todayRevenue += orderGrandTotal(o);
    }

    let pendingValueAtRisk = 0;
    for (const o of pendingUnpaidOrders) {
      pendingValueAtRisk += orderGrandTotal(o);
    }

    // Repeat-customer signal: same phone, >1 order in last 24h
    const since24h = new Date(Date.now() - 86_400_000);
    const phonesOnPage = [
      ...new Set(
        items
          .map((o) => String(o.customer?.phone || o.shippingAddress?.phone || "").replace(/\D/g, ""))
          .filter((p) => p.length >= 10)
      ),
    ];
    const phoneRepeatMap = new Map();
    if (phonesOnPage.length) {
      const phoneOr = phonesOnPage.flatMap((d) => [
        { "customer.phone": new RegExp(d) },
        { "shippingAddress.phone": new RegExp(d) },
        { "customer.email": new RegExp(`guest\\+${d}`, "i") },
      ]);
      const recentSamePhone = await Order.find(
        live({
          createdAt: { $gte: since24h },
          $or: phoneOr,
        })
      )
        .select("customer.phone customer.email shippingAddress.phone createdAt")
        .lean();
      for (const row of recentSamePhone) {
        const d = String(
          row.customer?.phone || row.shippingAddress?.phone || ""
        ).replace(/\D/g, "");
        const fromEmail = String(row.customer?.email || "").match(/guest\+(\d+)/i)?.[1] || "";
        const key = d.length >= 10 ? d : fromEmail;
        if (!key) continue;
        phoneRepeatMap.set(key, (phoneRepeatMap.get(key) || 0) + 1);
      }
    }

    const orders = items.map((o) => {
      const phone = o.customer?.phone || o.shippingAddress?.phone || o.customer?.customerId?.phone || "";
      const digits = String(phone).replace(/\D/g, "");
      const emailDigits = String(o.customer?.email || "").match(/guest\+(\d+)/i)?.[1] || "";
      const phoneKey = digits.length >= 10 ? digits : emailDigits;
      const ordersLast24h = phoneKey ? phoneRepeatMap.get(phoneKey) || 1 : 1;
      return {
        id: o._id.toString(),
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        customerName: o.customer?.name || o.customer?.customerId?.name || "Guest",
        customerEmail: o.customer?.email || o.customer?.customerId?.email || "",
        customerPhone: phone || emailDigits,
        shippingCity: o.shippingAddress?.city || "",
        shippingCountry: o.shippingAddress?.country || "",
        itemCount: Array.isArray(o.items) ? o.items.reduce((s, i) => s + (i.quantity || 0), 0) : 0,
        lineCount: Array.isArray(o.items) ? o.items.length : 0,
        // First few products, for the list's "Items" hover card (no extra request per order).
        lineItems: (Array.isArray(o.items) ? o.items : []).slice(0, 6).map((i) => ({
          name: i.name || "",
          quantity: Number(i.quantity) || 1,
          image: i.image || "",
          articleNo: i.articleNo || "",
          variant: i.variation || "",
        })),
        paymentMethod: String(o.paymentMethod || o.payment?.method || ""),
        courier: o.tracking?.carrier || "",
        shippedAt: o.shippedAt || null,
        deliveredAt: o.deliveredAt || null,
        total: orderGrandTotal(o),
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        reviewRequestedAt: o.reviewRequestedAt || null,
        payment: {
          paidAmount: Number(o.payment?.paidAmount ?? o.payment?.amount) || 0,
          remainingCod: Number(o.payment?.remainingCod) || 0,
          advanceRequired: Number(o.payment?.advanceRequired) || 0,
          advanceMode: String(o.payment?.advanceMode || ""),
          advancePolicyVersion: Number(o.payment?.advancePolicyVersion) || 0,
        },
        codConfirmed: Boolean(o.codConfirmed),
        whatsappNotified: Boolean(o.whatsappNotified),
        customerCancelled: isCustomerWaCancelled(o),
        trackingNumber: o.trackingNumber || o.tracking?.number || "",
        liveStatus: o.tracking?.lastStatus || "",
        liveLocation: o.tracking?.currentLocation || "",
        liveStatusAt: o.tracking?.lastStatusAt || null,
        tags: Array.isArray(o.tags) ? o.tags : [],
        ordersLast24h,
        isRepeatToday: ordersLast24h > 1,
        origin: orderOriginLabel(o) || "Direct",
        attributionChannel: o.attribution?.channel || "",
        aiAttributedSource: o.aiAttributedSource || "",
        ...(() => {
          const net = serializeCustomerNetwork(o);
          return {
            customerIp: net.customerIp,
            customerDevice: net.customerDevice,
            customerIpSummary: net.customerIpSummary,
          };
        })(),
        // Computed at query time (OR8) — never stored on the order document
        isStale:
          String(o.orderStatus || "").toLowerCase() === "pending" &&
          String(o.paymentStatus || "").toLowerCase() === "unpaid" &&
          o.createdAt != null &&
          now.getTime() - new Date(o.createdAt).getTime() >= 10 * 86_400_000,
      };
    });

    return NextResponse.json({
      success: true,
      orders,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
      productFilter: productFilterMeta,
      searchMeta: {
        query: search,
        trackingLookup,
        productTitleLookup,
        crossStatusLookup,
      },
      stats: {
        totalOrders,
        pending: pendingCount,
        processing: processingCount,
        delivered: deliveredCount,
        returned: returnedCount,
        courierSettled,
        deliveryRatio,
        returnRatio,
        // Aggregate money — Owner-only (per-order totals on rows stay visible)
        ...(hasCapability(listUser, "canViewFinancials")
          ? { todayRevenue, pendingValueAtRisk }
          : {}),
      },
      views: {
        all: totalOrders,
        unfulfilled: viewUnfulfilled,
        unpaid: viewUnpaid,
        needsAttention: viewNeedsAttention,
        today: viewToday,
        awaitingCustomer: viewAwaitingCustomer,
        advanceUnpaid: viewAdvanceUnpaid,
        reviewDue: viewReviewDue,
        toShip: viewToShip,
        withCourier: viewWithCourier,
        stuck: viewStuck,
        returned: viewReturned,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load orders." },
      { status: 500 }
    );
  }
}

/**
 * Create invoice / walk-in sale from admin.
 * Body: { customer, shippingAddress?, items[], shippingCost?, discount?, paymentMethod?, paymentStatus?, note? }
 */
export async function POST(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;

    await dbConnect();
    const body = await request.json().catch(() => ({}));

    const customerIn = body.customer && typeof body.customer === "object" ? body.customer : {};
    const shipIn =
      body.shippingAddress && typeof body.shippingAddress === "object" ? body.shippingAddress : {};

    const firstName = String(customerIn.firstName || shipIn.firstName || "").trim();
    const lastName = String(customerIn.lastName || shipIn.lastName || "").trim();
    const name =
      String(customerIn.name || "").trim() ||
      [firstName, lastName].filter(Boolean).join(" ").trim();
    const phone = String(customerIn.phone || shipIn.phone || "").trim();
    const email = String(customerIn.email || shipIn.email || "").trim().toLowerCase();

    if (!name) {
      return NextResponse.json(
        { success: false, error: "Customer name is required." },
        { status: 400 }
      );
    }
    if (!phone) {
      return NextResponse.json(
        { success: false, error: "Customer phone is required." },
        { status: 400 }
      );
    }
    if (!Array.isArray(body.items) || body.items.length < 1) {
      return NextResponse.json(
        { success: false, error: "Add at least one product." },
        { status: 400 }
      );
    }

    const productIds = [
      ...new Set(
        body.items
          .map((it) => String(it?.productId || "").trim())
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      ),
    ];
    const products =
      productIds.length > 0
        ? await Product.find({ _id: { $in: productIds } })
            .select("name media pricing inventory")
            .lean()
        : [];
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const normalizedItems = [];
    for (const raw of body.items) {
      const productIdRaw = String(raw?.productId || "").trim();
      const product =
        productIdRaw && mongoose.Types.ObjectId.isValid(productIdRaw)
          ? byId.get(productIdRaw)
          : null;
      const nameItem = String(raw?.name || product?.name || "").trim();
      const quantity = Math.max(1, Math.min(999, Math.round(Number(raw?.quantity) || 1)));
      let unitPrice = Number(raw?.unitPrice);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        unitPrice = product ? unitPriceFromProduct(product) : 0;
      }
      unitPrice = roundRupees(unitPrice);
      if (!nameItem) {
        return NextResponse.json(
          { success: false, error: "Each item needs a product name." },
          { status: 400 }
        );
      }
      const unitCost = Math.max(
        0,
        Number(
          (hasCapability(user, "canViewProductCosts") ? raw?.unitCost : undefined) ??
            product?.pricing?.costPerItem ??
            0
        ) || 0
      );
      const lineTotal = roundRupees(quantity * unitPrice);
      normalizedItems.push({
        productId: product ? product._id : null,
        name: nameItem.slice(0, 300),
        image: String(raw?.image || (product ? productImageFromDoc(product) : "") || "")
          .trim()
          .slice(0, 1000),
        variation: String(raw?.variation || "").trim().slice(0, 200),
        quantity,
        unitPrice,
        unitCost,
        total: lineTotal,
      });
    }

    const subtotal = roundRupees(
      normalizedItems.reduce((s, i) => s + Number(i.total || 0), 0)
    );
    const discount = roundRupees(body.discount);
    const shippingCost = roundRupees(body.shippingCost);
    const total = Math.max(0, roundRupees(subtotal - discount + shippingCost));

    let paymentMethod = String(body.paymentMethod || "cod").trim();
    if (!PAYMENT_METHODS.has(paymentMethod)) paymentMethod = "cod";

    let paymentStatus = String(body.paymentStatus || "unpaid").trim();
    if (!PAYMENT_STATUSES.has(paymentStatus)) paymentStatus = "unpaid";

    const city = String(shipIn.city || customerIn.city || "").trim();
    const street = String(
      shipIn.street || shipIn.address || shipIn.line1 || customerIn.address || ""
    ).trim();

    const orderNumber = await allocateOrderNumber();
    const adminLabel = user.name || user.email || "Admin";
    const note = String(body.note || "").trim().slice(0, 500);

    const order = await Order.create({
      orderNumber,
      customer: {
        firstName,
        lastName,
        name,
        email,
        phone,
        customerId: mongoose.Types.ObjectId.isValid(String(customerIn.customerId || ""))
          ? customerIn.customerId
          : null,
      },
      items: normalizedItems,
      subtotal,
      shippingCost,
      pricing: {
        subtotal,
        discount,
        shippingCost,
        shippingMethod: shippingCost > 0 ? "admin_invoice" : "pickup",
        shippingZone: "",
        total,
      },
      orderStatus: "confirmed",
      paymentStatus,
      paymentMethod,
      currency: "PKR",
      payment: {
        amount: total,
        paidAmount: paymentStatus === "paid" ? total : 0,
        paidAt: paymentStatus === "paid" ? new Date() : undefined,
      },
      shippingAddress: {
        firstName,
        lastName,
        name,
        email,
        phone,
        street,
        address: street,
        line1: street,
        city,
        country: String(shipIn.country || "Pakistan").trim() || "Pakistan",
      },
      statusHistory: [
        {
          status: "confirmed",
          changedBy: adminLabel,
          changedAt: new Date(),
          note: "Invoice created in admin",
        },
      ],
      timeline: [
        {
          status: "confirmed",
          title: "Invoice created",
          description: note || `Created by ${adminLabel} · ${normalizedItems.length} item(s)`,
          timestamp: new Date(),
          by: "admin",
        },
      ],
      ...(note
        ? {
            internalNotes: [
              {
                note,
                addedBy: adminLabel,
                addedAt: new Date(),
              },
            ],
          }
        : {}),
    });

    // Deduct stock for catalog products (walk-in / invoice sales)
    const stockMoves = [];
    for (const line of normalizedItems) {
      if (!line.productId) continue;
      try {
        const product = await Product.findById(line.productId);
        if (!product) continue;
        if (product.inventory?.trackInventory === false) continue;
        const qty = Number(product.inventory?.quantity) || 0;
        product.inventory = product.inventory || {};
        const taken = Math.min(qty, Number(line.quantity) || 0);
        product.inventory.quantity = Math.max(0, qty - line.quantity);
        await product.save();
        if (taken > 0) stockMoves.push({ type: "base", pid: String(product._id), qty: taken, name: product.name || "" });
        await syncStockAlertForProduct(product);
      } catch {
        /* non-fatal */
      }
    }

    if (stockMoves.length) {
      await Order.updateOne({ _id: order._id }, { $set: { stockMoves } }).catch(() => {});
    }

    await logActivity({
      user: user.userId || user.id || user._id,
      userName: adminLabel,
      action: `Invoice ${orderNumber} created`,
      resource: "Order",
      resourceId: order._id.toString(),
      details: { orderNumber, total, itemCount: normalizedItems.length },
      type: "create",
      ip: requestIp(request),
    });

    // GA4 counts website purchases in the browser; admin-typed sales are sent from here (once).
    sendAdminPurchaseToGa4(order).then((r) => {
      if (r.startsWith("failed")) console.error("[ga4] admin purchase:", r);
    });

    try {
      const adminMail = await sendAdminOrderNotification(order);
      if (!adminMail?.success && !adminMail?.skipped) {
        console.error("[email] admin invoice staff alert:", adminMail?.error || adminMail);
      }
    } catch (e) {
      console.error("[email] admin invoice staff alert:", e?.message || e);
    }
    try {
      await sendTemplatedCustomerEmail(order, "orderConfirmation");
    } catch (e) {
      console.error("[email] admin invoice confirmation:", e?.message || e);
    }
    if (paymentStatus === "paid") {
      try {
        await dispatchOrderLifecycleEmails(order, {
          prevStatus: "confirmed",
          nextStatus: "confirmed",
          prevPayment: "unpaid",
          nextPayment: "paid",
          prevTracking: "",
          nextTracking: "",
        });
      } catch (e) {
        console.error("[email] admin invoice payment:", e?.message || e);
      }
    }

    return NextResponse.json({
      success: true,
      order: {
        id: order._id.toString(),
        orderNumber: order.orderNumber,
        total,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Could not create invoice." },
      { status: 500 }
    );
  }
}

