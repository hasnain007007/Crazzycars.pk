/**
 * Single order: read and update (status, payment, internal notes).
 */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { logActivity } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import { hasCapability, stripLineItemCosts } from "@/lib/permissions";
import Order from "@/lib/models/Order.model";
import Invoice from "@/lib/models/Invoice.model";
import Product from "@/lib/models/Product.model";
import { orderGrandTotal, orderPricing } from "@/lib/orderFormat";
import { roundRupees } from "@/lib/currency";
import { partialRemainingCod, refreshUnpaidBookingAdvance } from "@/lib/codRemaining";
import { applyCancelStock } from "@/lib/orderStock";
import { ORDER_STATUS_TIMELINE_TITLES } from "@/lib/orderStatusTimeline";
import { isCustomerWaCancelled } from "@/lib/orderUi";
import { postexPublicTrackingUrl, storefrontTrackingUrl } from "@/lib/postex";
import {
  displayCourierName,
  isRunCourierOrder,
  looksLikeLeopardTrackingNumber,
  looksLikePostexTrackingNumber,
} from "@/lib/runcourier";
import { dispatchOrderLifecycleEmails, summarizeLifecycleEmailResults } from "@/lib/customerLifecycleEmail";
import {
  isBrokenCloudinaryUrl,
  productMainImageUrl,
} from "@/lib/resolveLineItemImage";
import { orderOriginLabel, originEvidence, serializeAttribution } from "@/lib/orderOrigin";

/** Manual Pakistani methods staff may assign (no card gateways). */
const STAFF_PAYMENT_METHODS = new Set([
  "cod",
  "jazzcash",
  "easypaisa",
  "bankTransfer",
  "hbl",
  "meezan",
  "ubl",
]);
import { serializeCustomerNetwork } from "@/lib/customerIpDisplay";
import { assertCodAdvanceAllowsDispatch, assertCodAdvanceAllowsStatus } from "@/lib/codAdvanceGate";
import { archiveCurrentTracking, serializePreviousTrackings } from "@/lib/previousTrackings";
import { ensureInternalNotesArray, normalizeInternalNotes } from "@/lib/internalNotes";

function requestIp(request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
}

/** Live courier brand for admin UI — never prefer stale schema-default Postex over RC. */
function resolveSerializedCourier(o) {
  const carrier = String(o?.courier || o?.tracking?.carrier || "").trim();
  const rcApi = String(o?.runCourierApi || "").trim();
  if (isRunCourierOrder(o) && rcApi && (!carrier || /postex/i.test(carrier))) {
    return displayCourierName(rcApi);
  }
  if (isRunCourierOrder(o) && carrier) return carrier;
  return carrier || "Postex";
}

async function productImageMapForOrder(doc) {
  const ids = [
    ...new Set(
      (doc?.items || [])
        .filter((i) => i?.productId && isBrokenCloudinaryUrl(i?.image))
        .map((i) => String(i.productId))
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
    ),
  ];
  if (!ids.length) return new Map();
  const products = await Product.find({ _id: { $in: ids } })
    .select("media.images")
    .lean();
  const map = new Map();
  for (const p of products) {
    const url = productMainImageUrl(p);
    if (url) map.set(String(p._id), url);
  }
  return map;
}

function serializeOrder(doc, productImageById = null) {
  if (!doc) return null;
  const o = doc;
  const pricing = orderPricing(o);
  const pop =
    o.customer?.customerId &&
    typeof o.customer.customerId === "object" &&
    o.customer.customerId._id;
  const imageMap = productImageById instanceof Map ? productImageById : null;
  return {
    id: o._id.toString(),
    orderNumber: o.orderNumber,
    invoiceId: o.invoiceId ? String(o.invoiceId) : null,
    invoiceNumber: o.invoiceNumber || "",
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    customer: {
      firstName: o.customer?.firstName || "",
      lastName: o.customer?.lastName || "",
      name: o.customer?.name || (pop ? o.customer.customerId.name : "") || "",
      email: o.customer?.email || (pop ? o.customer.customerId.email : "") || "",
      phone: o.customer?.phone || (pop ? o.customer.customerId.phone : "") || "",
      customerId: pop
        ? o.customer.customerId._id.toString()
        : o.customer?.customerId
          ? String(o.customer.customerId)
          : null,
    },
    currency: o.currency || "PKR",
    subtotal: pricing.subtotal,
    shippingCost: pricing.shippingCost,
    items: (o.items || []).map((i) => {
      let image = i.image || "";
      if (isBrokenCloudinaryUrl(image) && imageMap) {
        const pid = i.productId ? String(i.productId) : "";
        const live = pid ? imageMap.get(pid) || "" : "";
        image = live || "";
      }
      return {
      productId: i.productId ? String(i.productId) : null,
      articleNo: i.articleNo || "",
      name: i.name,
      image,
      variation: i.variation || "",
      selectedVariation: i.selectedVariation || null,
      selectedAddOns: Array.isArray(i.selectedAddOns)
        ? i.selectedAddOns.map((a) => ({
            name: String(a?.name || "").trim(),
            price: Math.max(0, Number(a?.price) || 0),
          })).filter((a) => a.name)
        : [],
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      unitCost: Number(i.unitCost) || 0,
      total: i.total,
    };
    }),
    pricing,
    orderStatus: o.orderStatus,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod || "",
    payment: (() => {
      const pay = o.payment;
      if (!pay || typeof pay !== "object") return {};
      const plain = typeof pay.toObject === "function" ? pay.toObject() : { ...pay };
      return {
        paypalOrderId: plain.paypalOrderId || "",
        paypalCaptureId: plain.paypalCaptureId || "",
        transactionId: plain.transactionId || "",
        stripePaymentIntentId: plain.stripePaymentIntentId || "",
        paidAt: plain.paidAt || null,
        amount: Number(plain.amount) || 0,
        paidAmount: Number(plain.paidAmount ?? plain.amount) || 0,
        remainingCod: Number(plain.remainingCod) || 0,
        advanceRequired: Number(plain.advanceRequired) || 0,
        advanceMode: String(plain.advanceMode || ""),
        advanceMaxPercent: Number(plain.advanceMaxPercent) || 0,
        advancePolicyVersion: Number(plain.advancePolicyVersion) || 0,
      };
    })(),
    paymentConfirmation: (() => {
      const pc = o.paymentConfirmation;
      if (!pc || typeof pc !== "object") {
        return { reference: "", confirmedBy: "", confirmedAt: null };
      }
      const plain = typeof pc.toObject === "function" ? pc.toObject() : { ...pc };
      return {
        reference: plain.reference || "",
        confirmedBy: plain.confirmedBy || "",
        confirmedAt: plain.confirmedAt || null,
      };
    })(),
    shippingAddress: o.shippingAddress || {},
    couponCode: o.couponCode || "",
    trackingNumber: o.trackingNumber || o.tracking?.number || "",
    courier: resolveSerializedCourier(o),
    trackingUrl: o.trackingUrl || o.tracking?.url || "",
    previousTrackings: serializePreviousTrackings(o),
    aiAttributedSource: o.aiAttributedSource || "",
    aiAttributedAt: o.aiAttributedAt || null,
    attribution: serializeAttribution(o.attribution),
    origin: orderOriginLabel(o) || "Direct",
    originEvidence: originEvidence(o),
    ...serializeCustomerNetwork(o),
    hasPostexLabel: Boolean(o.postexLabel),
    hasRunCourierLabel: Boolean(o.runCourierLabel) && isRunCourierOrder(o),
    runCourierApi: isRunCourierOrder(o) ? o.runCourierApi || "" : "",
    shippedAt: o.shippedAt || null,
    deliveredAt: o.deliveredAt || null,
    reviewRequestedAt: o.reviewRequestedAt || null,
    tracking: {
      number: o.trackingNumber || o.tracking?.number || "",
      carrier: resolveSerializedCourier(o),
      url: o.trackingUrl || o.tracking?.url || "",
      notifiedAt: o.tracking?.notifiedAt || null,
    },
    statusHistory: (Array.isArray(o.statusHistory) ? o.statusHistory : []).map((h) => ({
      id: h._id?.toString(),
      status: h.status,
      changedBy: h.changedBy,
      changedAt: h.changedAt,
      note: h.note || "",
    })),
    internalNotes: normalizeInternalNotes(o.internalNotes).map((n) => ({
      id: n._id?.toString(),
      note: n.note,
      addedBy: n.addedBy,
      addedAt: n.addedAt,
    })),
    tags: Array.isArray(o.tags) ? o.tags.map((t) => String(t)) : [],
    whatsappNotified: Boolean(o.whatsappNotified),
    codConfirmed: Boolean(o.codConfirmed),
    customerCancelled: isCustomerWaCancelled(o),
    timeline: (Array.isArray(o.timeline) ? o.timeline : []).map((t) => ({
      status: t.status,
      title: t.title,
      description: t.description || "",
      timestamp: t.timestamp,
      by: t.by || "system",
    })),
    emailHistory: (Array.isArray(o.emailHistory) ? o.emailHistory : []).map((em) => ({
      type: em.type,
      subject: em.subject || "",
      to: em.to || "",
      sentAt: em.sentAt,
      status: em.status || "sent",
    })),
    total: orderGrandTotal(o),
  };
}

/** Newest-first list neighbors (Shopify-style ↑ newer / ↓ older). */
async function findOrderNeighbors(doc) {
  const createdAt = doc.createdAt || new Date(0);
  const id = doc._id;
  const [newer, older] = await Promise.all([
    Order.findOne({
      $or: [
        { createdAt: { $gt: createdAt } },
        { createdAt, _id: { $gt: id } },
      ],
    })
      .sort({ createdAt: 1, _id: 1 })
      .select("_id orderNumber")
      .lean(),
    Order.findOne({
      $or: [
        { createdAt: { $lt: createdAt } },
        { createdAt, _id: { $lt: id } },
      ],
    })
      .sort({ createdAt: -1, _id: -1 })
      .select("_id orderNumber")
      .lean(),
  ]);
  return {
    prev: newer
      ? { id: String(newer._id), orderNumber: newer.orderNumber || "" }
      : null,
    next: older
      ? { id: String(older._id), orderNumber: older.orderNumber || "" }
      : null,
  };
}

export async function GET(request, context) {
  try {
    const viewer = getRequestUser(request);
    if (!viewer) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid id." }, { status: 400 });
    }
    await dbConnect();
    const doc = await Order.findById(id).populate("customer.customerId", "name email phone").lean();
    if (!doc) {
      return NextResponse.json({ success: false, error: "Not found." }, { status: 404 });
    }
    const neighbors = await findOrderNeighbors(doc);
    const imageMap = await productImageMapForOrder(doc);
    return NextResponse.json({
      success: true,
      order: stripLineItemCosts(serializeOrder(doc, imageMap), viewer),
      neighbors,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load order." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, context) {
  return PUT(request, context);
}

export async function PUT(request, context) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid id." }, { status: 400 });
    }
    await dbConnect();
    const order = await Order.findById(id);
    if (!order) {
      return NextResponse.json({ success: false, error: "Not found." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const adminName = user.name || "Admin";
    const updates = [];
    const prevStatus = order.orderStatus;
    const prevPayment = order.paymentStatus;
    const prevTracking = String(order.trackingNumber || order.tracking?.number || "").trim();

    if (body.orderNumber !== undefined) {
      const nextNumber = String(body.orderNumber || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 48);
      if (!nextNumber) {
        return NextResponse.json(
          { success: false, error: "Order number cannot be empty." },
          { status: 400 }
        );
      }
      if (!/^[A-Za-z0-9][A-Za-z0-9._/#\- ]{1,47}$/.test(nextNumber)) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Order number may use letters, numbers, spaces, and . _ / # - (2–48 characters).",
          },
          { status: 400 }
        );
      }
      const prevNumber = String(order.orderNumber || "").trim();
      if (nextNumber !== prevNumber) {
        const clash = await Order.findOne({
          orderNumber: nextNumber,
          _id: { $ne: order._id },
        })
          .select("_id orderNumber")
          .lean();
        if (clash) {
          return NextResponse.json(
            { success: false, error: `Order number "${nextNumber}" is already used.` },
            { status: 409 }
          );
        }
        order.orderNumber = nextNumber;
        if (!Array.isArray(order.timeline)) order.timeline = [];
        order.timeline.push({
          status: "order_number_changed",
          title: "Order number changed",
          description: `${adminName} changed order number: ${prevNumber || "—"} → ${nextNumber}`,
          timestamp: new Date(),
          by: "admin",
        });
        order.markModified("timeline");
        updates.push(`orderNumber → ${nextNumber}`);

        // Keep linked invoice search/index in sync when present.
        if (order.invoiceId && mongoose.Types.ObjectId.isValid(String(order.invoiceId))) {
          await Invoice.updateOne(
            { _id: order.invoiceId },
            { $set: { orderNumber: nextNumber } }
          ).catch(() => {});
        } else if (prevNumber) {
          await Invoice.updateMany(
            { orderNumber: prevNumber },
            { $set: { orderNumber: nextNumber } }
          ).catch(() => {});
        }
      }
    }

    if (body.orderStatus !== undefined && body.orderStatus !== order.orderStatus) {
      const allowed = [
        "pending",
        "confirmed",
        "processing",
        "packed",
        "shipped",
        "delivered",
        "returned",
        "cancelled",
        "refunded",
        "disputed",
      ];
      if (!allowed.includes(body.orderStatus)) {
        return NextResponse.json({ success: false, error: "Invalid order status." }, { status: 400 });
      }
      const allowWithoutAdvance = Boolean(
        body.allowWithoutAdvance || body.skipCodAdvanceGate || body.bookWithoutAdvance
      );
      const statusGate = assertCodAdvanceAllowsStatus(order, body.orderStatus, {
        allowWithoutAdvance,
      });
      if (!statusGate.ok) {
        return NextResponse.json(
          { success: false, error: statusGate.error, code: "COD_ADVANCE_UNPAID" },
          { status: 409 }
        );
      }
      const note = typeof body.statusChangeNote === "string" ? body.statusChangeNote.trim().slice(0, 2000) : "";
      order.orderStatus = body.orderStatus;
      order.statusHistory.push({
        status: body.orderStatus,
        changedBy: adminName,
        changedAt: new Date(),
        note: statusGate.overridden
          ? [note, "Override: status changed while COD advance unpaid"].filter(Boolean).join(" — ")
          : note,
      });
      if (statusGate.overridden) {
        if (!Array.isArray(order.timeline)) order.timeline = [];
        order.timeline.push({
          status: "cod_advance_override",
          title: "Status changed without COD advance",
          description: `${adminName} set status to ${body.orderStatus} while COD advance was unpaid (manual override).`,
          timestamp: new Date(),
          by: "admin",
        });
      }
      const statusInfo = ORDER_STATUS_TIMELINE_TITLES[body.orderStatus] || {
        title: body.orderStatus,
        description: "",
      };
      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({
        status: body.orderStatus,
        title: statusInfo.title,
        description: statusInfo.description,
        timestamp: new Date(),
        by: "admin",
      });
      order.markModified("timeline");
      updates.push(`orderStatus → ${body.orderStatus}`);
      const stockChange = await applyCancelStock(order, prevStatus, body.orderStatus);
      if (stockChange.restored?.length) updates.push("stock returned");
      if (stockChange.retaken?.length) updates.push("stock taken again");
    }

    if (body.paymentStatus !== undefined) {
      const allowedPay = ["unpaid", "paid", "refunded", "partial", "failed"];
      const nextPay = String(body.paymentStatus || "").toLowerCase().trim();
      if (!allowedPay.includes(nextPay)) {
        return NextResponse.json({ success: false, error: "Invalid payment status." }, { status: 400 });
      }

      const statusChanging = nextPay !== order.paymentStatus;
      if (statusChanging) {
        order.paymentStatus = nextPay;
        updates.push(`paymentStatus → ${nextPay}`);
      }

      const paymentRef = String(body.paymentReference ?? body.transactionId ?? "").trim();

      if (nextPay === "partial") {
        const total = roundRupees(orderGrandTotal(order));
        const paidAmount = roundRupees(body.paidAmount);
        if (!Number.isFinite(Number(body.paidAmount)) || paidAmount < 0) {
          return NextResponse.json(
            { success: false, error: "Enter a valid paid amount for partial payment." },
            { status: 400 }
          );
        }
        if (paidAmount <= 0) {
          return NextResponse.json(
            { success: false, error: "Partial payment must be greater than Rs. 0." },
            { status: 400 }
          );
        }
        if (total > 0 && paidAmount >= total) {
          return NextResponse.json(
            {
              success: false,
              error: "Paid amount covers the full order total — mark payment status as Paid instead.",
            },
            { status: 400 }
          );
        }
        const remainingCod = Math.max(0, total - paidAmount);
        if (!order.payment || typeof order.payment !== "object") order.payment = {};
        order.payment.paidAmount = paidAmount;
        order.payment.remainingCod = remainingCod;
        order.payment.amount = paidAmount;
        if (paymentRef) {
          order.payment.transactionId = paymentRef;
          order.paymentConfirmation = {
            reference: paymentRef,
            confirmedBy: adminName,
            confirmedAt: new Date(),
          };
          order.markModified("paymentConfirmation");
          updates.push(`paymentConfirmation → ${paymentRef}`);
        }
        order.markModified("payment");
        updates.push(`partial: paid ${paidAmount}, remaining COD ${remainingCod}`);
      } else if (statusChanging && ["unpaid", "paid", "refunded", "failed"].includes(nextPay)) {
        if (!order.payment || typeof order.payment !== "object") order.payment = {};
        if (nextPay === "paid") {
          if (!paymentRef) {
            return NextResponse.json(
              {
                success: false,
                error: "Enter a transaction ID / payment reference when marking paid.",
              },
              { status: 400 }
            );
          }
          const total = roundRupees(orderGrandTotal(order));
          order.payment.paidAmount = total;
          order.payment.remainingCod = 0;
          order.payment.amount = total;
          order.payment.paidAt = order.payment.paidAt || new Date();
          order.payment.transactionId = paymentRef;
          order.paymentConfirmation = {
            reference: paymentRef,
            confirmedBy: adminName,
            confirmedAt: new Date(),
          };
          order.markModified("paymentConfirmation");
          updates.push(`paymentConfirmation → ${paymentRef}`);
        } else if (nextPay === "unpaid") {
          order.payment.paidAmount = 0;
          order.payment.remainingCod = 0;
          order.payment.amount = 0;
        }
        order.markModified("payment");
      } else if (!statusChanging) {
        return NextResponse.json(
          { success: false, error: "Select a different payment status." },
          { status: 400 }
        );
      }
    }

    if (body.paymentMethod !== undefined) {
      const nextMethod = String(body.paymentMethod || "").trim();
      if (!STAFF_PAYMENT_METHODS.has(nextMethod)) {
        return NextResponse.json({ success: false, error: "Invalid payment method." }, { status: 400 });
      }
      const prevMethod = String(order.paymentMethod || "").trim();
      if (nextMethod !== prevMethod) {
        order.paymentMethod = nextMethod;
        if (!Array.isArray(order.timeline)) order.timeline = [];
        order.timeline.push({
          status: "payment_method_changed",
          title: "Payment method changed",
          description: `${adminName} changed payment method: ${prevMethod || "—"} → ${nextMethod}`,
          timestamp: new Date(),
          by: "admin",
        });
        order.markModified("timeline");
        updates.push(`paymentMethod → ${nextMethod}`);
      }
    }

    const pricingTouched =
      Array.isArray(body.items) ||
      body.shippingCost !== undefined ||
      body.deliveryEnabled !== undefined ||
      body.discount !== undefined;
    if (Array.isArray(body.items)) {
      if (body.items.length < 1) {
        return NextResponse.json(
          { success: false, error: "Order must have at least one item." },
          { status: 400 }
        );
      }
      const normalizedItems = [];
      const previousItems = Array.isArray(order.items) ? order.items : [];
      const canSetCost = hasCapability(user, "canViewProductCosts");
      for (let itemIdx = 0; itemIdx < body.items.length; itemIdx += 1) {
        const raw = body.items[itemIdx];
        const name = String(raw?.name || "").trim();
        const quantity = Math.max(1, Math.min(999, Math.round(Number(raw?.quantity) || 1)));
        const unitPrice = roundRupees(raw?.unitPrice);
        if (!name) {
          return NextResponse.json(
            { success: false, error: "Each item needs a product name." },
            { status: 400 }
          );
        }
        if (!Number.isFinite(unitPrice)) {
          return NextResponse.json(
            { success: false, error: "Each item needs a valid unit price." },
            { status: 400 }
          );
        }
        const lineTotal = roundRupees(quantity * unitPrice);
        let productId = null;
        if (raw?.productId && mongoose.Types.ObjectId.isValid(String(raw.productId))) {
          productId = raw.productId;
        }
        const selectedAddOns = Array.isArray(raw?.selectedAddOns)
          ? raw.selectedAddOns
              .map((a) => ({
                name: String(a?.name || "").trim().slice(0, 120),
                price: roundRupees(a?.price),
              }))
              .filter((a) => a.name)
              .slice(0, 20)
          : [];
        let selectedVariation =
          raw?.selectedVariation && typeof raw.selectedVariation === "object"
            ? { ...raw.selectedVariation }
            : null;
        if (selectedVariation) {
          const opts = selectedVariation.selectedOptions;
          if (!opts || typeof opts !== "object" || Array.isArray(opts)) {
            const choices = Array.isArray(selectedVariation.choices)
              ? selectedVariation.choices
              : [];
            if (choices.length) {
              const selectedOptions = {};
              for (const c of choices) {
                const key = String(c?.variationName || c?.name || "").trim();
                const val = String(c?.optionValue || c?.value || "").trim();
                if (key && val) selectedOptions[key] = val;
              }
              selectedVariation.selectedOptions = selectedOptions;
            }
          }
          if (!selectedVariation.label && raw?.variation) {
            selectedVariation.label = String(raw.variation).trim().slice(0, 200);
          }
        }
        const prev =
          previousItems.find(
            (p, idx) =>
              idx === itemIdx &&
              String(p?.productId || "") === String(productId || "")
          ) ||
          previousItems.find((p) => String(p?.productId || "") === String(productId || "")) ||
          null;
        const articleNo =
          String(raw?.articleNo || prev?.articleNo || "").trim().slice(0, 120);
        // Only cost-viewers may set cost; everyone else keeps the checkout snapshot.
        const unitCost = Math.max(
          0,
          Number(canSetCost ? raw?.unitCost ?? prev?.unitCost : prev?.unitCost) || 0
        );
        normalizedItems.push({
          productId,
          articleNo,
          name: name.slice(0, 300),
          image: String(raw?.image || "").trim().slice(0, 1000),
          variation: String(raw?.variation || "").trim().slice(0, 200),
          selectedVariation,
          selectedAddOns,
          quantity,
          unitPrice,
          unitCost,
          total: lineTotal,
        });
      }

      const subtotal = roundRupees(
        normalizedItems.reduce((s, i) => s + Number(i.total || 0), 0)
      );
      const discount =
        body.discount !== undefined
          ? Math.min(subtotal, roundRupees(body.discount))
          : roundRupees(order.pricing?.discount);

      let shippingCost = roundRupees(order.pricing?.shippingCost ?? order.shippingCost ?? 0);
      if (body.deliveryEnabled === false) {
        shippingCost = 0;
      } else if (body.shippingCost !== undefined) {
        shippingCost = roundRupees(body.shippingCost);
      } else if (body.deliveryEnabled === true && body.shippingCost === undefined && shippingCost <= 0) {
        shippingCost = 250;
      }

      const total = Math.max(0, roundRupees(subtotal - discount + shippingCost));

      order.items = normalizedItems;
      order.subtotal = subtotal;
      order.shippingCost = shippingCost;
      order.pricing = {
        ...(order.pricing?.toObject?.() || order.pricing || {}),
        subtotal,
        discount,
        shippingCost,
        shippingMethod: order.pricing?.shippingMethod || "",
        shippingZone: order.pricing?.shippingZone || "",
        total,
      };
      order.markModified("items");
      order.markModified("pricing");

      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({
        status: "items_updated",
        title: "Order items updated by admin",
        description: `${normalizedItems.length} item(s) · total Rs. ${total}`,
        timestamp: new Date(),
        by: "admin",
      });
      order.markModified("timeline");
      updates.push("items & pricing updated");
    } else if (
      body.shippingCost !== undefined ||
      body.deliveryEnabled !== undefined ||
      body.discount !== undefined
    ) {
      const subtotal = roundRupees(
        Number(order.pricing?.subtotal ?? order.subtotal) || 0
      );
      const discount =
        body.discount !== undefined
          ? Math.min(subtotal, roundRupees(body.discount))
          : roundRupees(order.pricing?.discount);
      let shippingCost = roundRupees(order.pricing?.shippingCost ?? order.shippingCost ?? 0);
      if (body.deliveryEnabled === false) shippingCost = 0;
      else if (body.shippingCost !== undefined) shippingCost = roundRupees(body.shippingCost);
      const total = Math.max(0, roundRupees(subtotal - discount + shippingCost));
      order.shippingCost = shippingCost;
      order.pricing = {
        ...(order.pricing?.toObject?.() || order.pricing || {}),
        subtotal,
        discount,
        shippingCost,
        shippingMethod: order.pricing?.shippingMethod || "",
        shippingZone: order.pricing?.shippingZone || "",
        total,
      };
      order.markModified("pricing");
      updates.push(
        body.discount !== undefined ? `discount → ${discount}` : `shipping → ${shippingCost}`
      );
    }

    // Items, discount or delivery changed after an advance: keep the saved remaining COD
    // in step with the new total (ORD-2026-00753 was booked with the old remaining).
    if (
      String(order.paymentStatus || "").toLowerCase() === "partial" &&
      order.payment &&
      typeof order.payment === "object"
    ) {
      const freshRemaining = partialRemainingCod(order, order.pricing?.total ?? order.total);
      if (Number(order.payment.remainingCod) !== freshRemaining) {
        order.payment.remainingCod = freshRemaining;
        order.markModified("payment");
        updates.push(`remaining COD → ${freshRemaining}`);
      }
    }

    // Same change on an order whose advance is still unpaid: advance tier and COD balance follow the new total.
    if (pricingTouched && refreshUnpaidBookingAdvance(order)) {
      order.markModified("payment");
      updates.push(`advance → ${order.payment.advanceRequired}, remaining COD → ${order.payment.remainingCod}`);
    }

    if (body.shippingAddress && typeof body.shippingAddress === "object") {
      const sa = body.shippingAddress;
      const name = String(
        sa.name || [sa.firstName, sa.lastName].filter(Boolean).join(" ")
      ).trim();
      const phone = String(sa.phone || "").trim();
      const city = String(sa.city || "").trim();

      if (!name || !phone || !city) {
        return NextResponse.json(
          { success: false, error: "Shipping address requires name, phone, and city." },
          { status: 400 }
        );
      }

      const province = String(sa.province || sa.state || "").trim();
      const line1 = String(sa.street || sa.line1 || "").trim();

      order.shippingAddress = {
        name,
        firstName: String(sa.firstName || "").trim(),
        lastName: String(sa.lastName || "").trim(),
        phone,
        street: line1,
        line1,
        address: String(sa.address || "").trim() || line1,
        city,
        state: province,
        province,
        zip: String(sa.zip || sa.postalCode || sa.postcode || "").trim(),
        postcode: String(sa.zip || sa.postalCode || sa.postcode || "").trim(),
        postalCode: String(sa.zip || sa.postalCode || sa.postcode || "").trim(),
        country: "Pakistan",
        email: String(order.shippingAddress?.email || sa.email || "").trim(),
        nif: String(order.shippingAddress?.nif || "").trim(),
      };
      order.markModified("shippingAddress");

      const instructions = String(body.shippingInstructions || "").trim();
      if (instructions) {
        ensureInternalNotesArray(order);
        order.internalNotes.push({
          note: `Shipping instructions: ${instructions.slice(0, 2000)}`,
          addedBy: adminName,
          addedAt: new Date(),
        });
      }

      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({
        status: "address_updated",
        title: "Shipping address updated by admin",
        description: [city, province].filter(Boolean).join(", "),
        timestamp: new Date(),
        by: "admin",
      });
      order.markModified("timeline");
      updates.push("shipping address updated");
    }

    if (body.internalNote && typeof body.internalNote.note === "string") {
      const text = body.internalNote.note.trim();
      if (text) {
        ensureInternalNotesArray(order);
        order.internalNotes.push({
          note: text.slice(0, 5000),
          addedBy: adminName,
          addedAt: new Date(),
        });
        updates.push("internal note added");
      }
    }

    if (body.tags !== undefined) {
      const nextTags = Array.isArray(body.tags)
        ? [
            ...new Set(
              body.tags
                .map((t) => String(t || "").trim().toLowerCase().slice(0, 40))
                .filter(Boolean)
            ),
          ].slice(0, 20)
        : [];
      order.tags = nextTags;
      order.markModified("tags");
      updates.push(`tags → [${nextTags.join(", ")}]`);
      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({
        status: order.orderStatus,
        title: "Tags updated",
        description: nextTags.length ? nextTags.join(", ") : "(cleared)",
        timestamp: new Date(),
        by: adminName,
      });
    }

    if (body.whatsappNotified !== undefined) {
      const next = Boolean(body.whatsappNotified);
      if (Boolean(order.whatsappNotified) !== next) {
        order.whatsappNotified = next;
        updates.push(next ? "WhatsApp confirmation opened" : "WhatsApp notified cleared");
        if (next) {
          if (!Array.isArray(order.timeline)) order.timeline = [];
          order.timeline.push({
            status: order.orderStatus,
            title: "WhatsApp confirmation sent",
            description: "Customer confirmation message opened / sent via WhatsApp",
            timestamp: new Date(),
            by: adminName,
          });
        }
      }
    }

    const trackingNumberIn =
      body.trackingNumber !== undefined
        ? String(body.trackingNumber || "").trim().slice(0, 120)
        : body.tracking?.number !== undefined
          ? String(body.tracking.number || "").trim().slice(0, 120)
          : undefined;
    const courierIn =
      body.courier !== undefined
        ? String(body.courier || "Postex").trim().slice(0, 120)
        : body.tracking?.carrier !== undefined
          ? String(body.tracking.carrier || "Postex").trim().slice(0, 120)
          : undefined;

    if (trackingNumberIn !== undefined || courierIn !== undefined) {
      const number = trackingNumberIn ?? order.trackingNumber ?? order.tracking?.number ?? "";
      const carrier = courierIn ?? order.courier ?? order.tracking?.carrier ?? "Postex";
      const url =
        String(body.trackingUrl || body.tracking?.url || "").trim().slice(0, 500) ||
        (number ? storefrontTrackingUrl(number) : "") ||
        (number && carrier.toLowerCase() === "postex"
          ? postexPublicTrackingUrl(number)
          : order.trackingUrl || order.tracking?.url || "");

      const archived = archiveCurrentTracking(order, {
        nextTrackingNumber: number,
        reason: "manual_replace",
        replacedBy: adminName,
      });
      if (archived?.trackingNumber) {
        updates.push(`Previous tracking kept: ${archived.trackingNumber}`);
      }

      order.trackingNumber = number;
      order.courier = carrier;
      order.trackingUrl = url;
      order.tracking = {
        number,
        carrier,
        url,
        notifiedAt: order.tracking?.notifiedAt || null,
      };
      // Keep RC / PostEx fields consistent with the carrier + CN shape.
      const carrierLow = String(carrier || "").toLowerCase();
      if (carrierLow.includes("postex") || looksLikePostexTrackingNumber(number)) {
        if (!looksLikeLeopardTrackingNumber(number)) {
          order.runCourierApi = "";
          order.runCourierLabel = undefined;
          order.runCourierBookedAt = undefined;
        }
      } else if (
        /leopard|trax|tcs|m&p|mnp|daewoo|run\s*courier|runcourier/i.test(carrier) ||
        looksLikeLeopardTrackingNumber(number)
      ) {
        if (/leopard/i.test(carrier) || looksLikeLeopardTrackingNumber(number)) {
          order.runCourierApi = order.runCourierApi || "Leopard2";
        } else if (/trax/i.test(carrier)) {
          order.runCourierApi = order.runCourierApi || "Trax";
        } else if (/tcs/i.test(carrier)) {
          order.runCourierApi = order.runCourierApi || "TCS";
        } else if (/m&p|mnp/i.test(carrier)) {
          order.runCourierApi = order.runCourierApi || "M&P";
        } else {
          order.runCourierApi = order.runCourierApi || "Leopard2";
        }
        order.postexLabel = undefined;
        order.postexShipType = undefined;
      }

      if (number) {
        const shipFrom = new Set(["pending", "confirmed", "processing", "packed"]);
        if (shipFrom.has(String(order.orderStatus || "")) && order.orderStatus !== "shipped") {
          const allowWithoutAdvance = Boolean(
            body.allowWithoutAdvance || body.skipCodAdvanceGate || body.bookWithoutAdvance
          );
          const shipGate = assertCodAdvanceAllowsDispatch(order, { allowWithoutAdvance });
          if (!shipGate.ok) {
            return NextResponse.json(
              { success: false, error: shipGate.error, code: "COD_ADVANCE_UNPAID" },
              { status: 409 }
            );
          }
          order.orderStatus = "shipped";
          if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
          order.statusHistory.push({
            status: "shipped",
            changedBy: adminName,
            changedAt: new Date(),
            note: shipGate.overridden
              ? `Auto-shipped — tracking ${number} (without COD advance — manual override)`
              : `Auto-shipped — tracking ${number}`,
          });
          const statusInfo = ORDER_STATUS_TIMELINE_TITLES.shipped || {
            title: "Shipped",
            description: "",
          };
          if (!Array.isArray(order.timeline)) order.timeline = [];
          order.timeline.push({
            status: "shipped",
            title: statusInfo.title,
            description: statusInfo.description,
            timestamp: new Date(),
            by: "admin",
          });
          order.markModified("timeline");
          updates.push("orderStatus → shipped");
        }
        if (!order.shippedAt) {
          order.shippedAt = new Date();
        }
        updates.push(`Tracking added: ${number}`);
      } else {
        updates.push("Tracking updated");
      }
    } else if (body.tracking && typeof body.tracking === "object") {
      const number = String(body.tracking.number || "").trim().slice(0, 120);
      const carrier = String(body.tracking.carrier || "Postex").trim().slice(0, 120);
      const url =
        String(body.tracking.url || "").trim().slice(0, 500) ||
        (number ? storefrontTrackingUrl(number) : "") ||
        (number && carrier.toLowerCase() === "postex" ? postexPublicTrackingUrl(number) : "");
      const archived = archiveCurrentTracking(order, {
        nextTrackingNumber: number,
        reason: "manual_replace",
        replacedBy: adminName,
      });
      if (archived?.trackingNumber) {
        updates.push(`Previous tracking kept: ${archived.trackingNumber}`);
      }
      order.trackingNumber = number;
      order.courier = carrier;
      order.trackingUrl = url;
      order.tracking = {
        number,
        carrier,
        url,
        notifiedAt: order.tracking?.notifiedAt || null,
      };
      if (number && ["pending", "confirmed", "processing", "packed"].includes(String(order.orderStatus || ""))) {
        const allowWithoutAdvance = Boolean(
          body.allowWithoutAdvance || body.skipCodAdvanceGate || body.bookWithoutAdvance
        );
        const shipGate = assertCodAdvanceAllowsDispatch(order, { allowWithoutAdvance });
        if (!shipGate.ok) {
          return NextResponse.json(
            { success: false, error: shipGate.error, code: "COD_ADVANCE_UNPAID" },
            { status: 409 }
          );
        }
        order.orderStatus = "shipped";
        order.shippedAt = order.shippedAt || new Date();
        updates.push(
          shipGate.overridden
            ? "orderStatus → shipped (without COD advance — override)"
            : "orderStatus → shipped"
        );
      }
      updates.push(number ? `Tracking added: ${number}` : "Tracking updated");
    }

    if (!updates.length) {
      const lean = await Order.findById(id).populate("customer.customerId", "name email phone").lean();
      const imageMap = await productImageMapForOrder(lean);
      return NextResponse.json({ success: true, order: stripLineItemCosts(serializeOrder(lean, imageMap), user), changed: false });
    }

    await order.save();

    let emailSummary = {
      trackingEmail: "none",
      trackingEmailOk: false,
      trackingEmailError: "",
    };
    try {
      const emailResults = await dispatchOrderLifecycleEmails(order, {
        prevStatus,
        nextStatus: order.orderStatus,
        prevPayment,
        nextPayment: order.paymentStatus,
        prevTracking,
        nextTracking: String(order.trackingNumber || order.tracking?.number || "").trim(),
      });
      emailSummary = summarizeLifecycleEmailResults(emailResults);
    } catch (e) {
      console.error("[email] order lifecycle:", e?.message || e);
      emailSummary = {
        trackingEmail: "failed",
        trackingEmailOk: false,
        trackingEmailError: e?.message || "Email failed",
      };
    }

    await logActivity({
      user: user.userId,
      userName: adminName,
      action: `Order ${order.orderNumber} updated: ${updates.join(", ")}`,
      resource: "Order",
      resourceId: id,
      details: { updates },
      type: "update",
      ip: requestIp(request),
    });

    const lean = await Order.findById(id).populate("customer.customerId", "name email phone").lean();
    const imageMap = await productImageMapForOrder(lean);
    return NextResponse.json({
      success: true,
      order: stripLineItemCosts(serializeOrder(lean, imageMap), user),
      changed: true,
      ...emailSummary,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Update failed." },
      { status: 500 }
    );
  }
}
