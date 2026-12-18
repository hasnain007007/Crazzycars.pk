import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { logActivity } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Order from "@/lib/models/Order.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { ORDER_STATUS_TIMELINE_TITLES } from "@/lib/orderStatusTimeline";
import { orderGrandTotal } from "@/lib/orderFormat";
import { dispatchOrderLifecycleEmails, summarizeLifecycleEmailResults } from "@/lib/customerLifecycleEmail";
import {
  createPostexShipment,
  fetchPostexLabel,
  buildCleanStreetAddress,
  isPrepaidOrder,
  resolvePostexCodAmount,
  storefrontTrackingUrl,
  POSTEX_CITY_PERSIST_REASONS,
} from "@/lib/postex";
import { assertCodAdvanceAllowsDispatch } from "@/lib/codAdvanceGate";
import { archiveCurrentTracking } from "@/lib/previousTrackings";
import { codAmountMismatch } from "@/lib/codRemaining";

function requestIp(request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
}

function applyShipmentToOrder(order, { trackingNumber, label, adminName, rebook = false, shipType = "" }) {
  const tn = String(trackingNumber || "").trim();
  const type = String(shipType || "").trim() || "Normal";
  // Saved so the CrazzyCars airbill prints the real type (it always said "Normal").
  order.postexShipType = type;
  const typeBit = type !== "Normal" ? ` (${type} shipment)` : "";
  const url = storefrontTrackingUrl(tn);

  const archived = archiveCurrentTracking(order, {
    nextTrackingNumber: tn,
    reason: rebook ? "rebook" : "book",
    replacedBy: adminName,
  });

  order.trackingNumber = tn;
  order.courier = "Postex";
  order.trackingUrl = url;
  // Clear opposing Run Courier fields so tracking never looks like Leopards + PostEx.
  order.runCourierApi = "";
  order.runCourierLabel = undefined;
  order.runCourierBookedAt = undefined;
  order.tracking = {
    number: tn,
    carrier: "Postex",
    url,
    notifiedAt: null,
  };
  if (label) {
    order.postexLabel = String(label);
  }

  const wasNotShipped = order.orderStatus !== "shipped" && order.orderStatus !== "delivered";
  if (wasNotShipped) {
    order.orderStatus = "shipped";
    order.statusHistory.push({
      status: "shipped",
      changedBy: adminName,
      changedAt: new Date(),
      note: `Shipment booked with Postex — ${tn}`,
    });
    const statusInfo = ORDER_STATUS_TIMELINE_TITLES.shipped || {
      title: "Order Shipped",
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
  }

  if (!Array.isArray(order.timeline)) order.timeline = [];
  const prevBit = archived?.trackingNumber
    ? ` Previous tracking kept: ${archived.trackingNumber}.`
    : "";
  order.timeline.push({
    status: rebook || archived ? "postex_rebooked" : "postex_booked",
    title: rebook || archived ? `Postex rebooked${typeBit}` : `Shipment booked with Postex${typeBit}`,
    description: `Tracking number assigned: ${tn}.${prevBit}`,
    timestamp: new Date(),
    by: "admin",
  });

  if (!order.shippedAt) {
    order.shippedAt = new Date();
  }

  order.markModified("timeline");
  order.markModified("tracking");
}

export async function POST(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;

    const body = await request.json().catch(() => ({}));
    const orderId = String(body.orderId || "").trim();
    const rebook = Boolean(body.rebook);
    const allowWithoutAdvance = Boolean(
      body.allowWithoutAdvance || body.skipCodAdvanceGate || body.bookWithoutAdvance
    );

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json({ success: false, error: "Invalid order id." }, { status: 400 });
    }

    await dbConnect();
    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
    }

    const advanceGate = assertCodAdvanceAllowsDispatch(order, { allowWithoutAdvance });
    if (!advanceGate.ok) {
      return NextResponse.json(
        { success: false, error: advanceGate.error, code: "COD_ADVANCE_UNPAID" },
        { status: 409 }
      );
    }

    const existingTracking = String(order.trackingNumber || order.tracking?.number || "").trim();
    const prevStatus = order.orderStatus;
    if (existingTracking && !rebook) {
      return NextResponse.json(
        {
          success: false,
          error: "Order already has a tracking number. Use rebook to create a new shipment.",
          trackingNumber: existingTracking,
        },
        { status: 409 }
      );
    }

    const settings =
      (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).lean()) ||
      (await Settings.findOne({}).lean()) ||
      {};

    // What the customer still owes right now, worked out fresh (ignores the booking box).
    const freshDue = resolvePostexCodAmount(order.toObject(), {}, settings.courier || {});
    if (!body.confirmCodDifference) {
      const mismatch = codAmountMismatch(body.codAmount, freshDue);
      if (mismatch) return NextResponse.json(mismatch, { status: 409 });
    }

    const adminName = user.name || "Admin";
    if (advanceGate.overridden) {
      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({
        status: "cod_advance_override",
        title: "Shipped without COD advance",
        description: `${adminName} booked PostEx while COD advance was still unpaid (manual override).`,
        timestamp: new Date(),
        by: "admin",
      });
      order.markModified("timeline");
    }
    const bookingOptions = {
      handling: body.handling,
      type: body.type,
      pieces: body.pieces,
      invoiceDivision: body.invoiceDivision,
      remarks: body.remarks,
      weight: body.weight,
      pickupAddressCode: body.pickupAddressCode,
      paymentMethod: body.paymentMethod,
      cityName: body.cityName || body.city || "",
      deliveryAddress: body.deliveryAddress || "",
      customerName: body.customerName || "",
      codAmount: body.codAmount,
    };

    // Optional pre-book edits from PostEx recheck modal.
    if (body.shippingAddress && typeof body.shippingAddress === "object") {
      const sa = body.shippingAddress;
      if (!order.shippingAddress) order.shippingAddress = {};
      if (sa.street != null || sa.address != null) {
        const street = String(sa.street || sa.address || "").trim();
        order.shippingAddress.street = street;
        order.shippingAddress.line1 = street;
        order.shippingAddress.address = street;
      }
      if (sa.area != null) order.shippingAddress.area = String(sa.area || "").trim();
      if (sa.phone != null) {
        const phone = String(sa.phone || "").trim();
        order.shippingAddress.phone = phone;
        if (!order.customer) order.customer = {};
        order.customer.phone = phone;
        order.markModified("customer");
      }
      if (sa.name != null) {
        const name = String(sa.name || "").trim();
        if (name) {
          order.shippingAddress.name = name;
          if (!order.customer) order.customer = {};
          order.customer.name = name;
          order.markModified("customer");
        }
      }
      if (sa.city != null) order.shippingAddress.city = String(sa.city || "").trim();
      order.markModified("shippingAddress");
    }

    const result = await createPostexShipment(
      { order: order.toObject(), settings },
      { settings, bookingOptions }
    );

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Booking failed.",
          suggestions: result.suggestions || [],
        },
        { status: 400 }
      );
    }

    let label = result.label || "";
    if (!label) {
      const labelRes = await fetchPostexLabel(result.trackingNumber, { settingsCourier: settings.courier });
      if (labelRes.success) label = labelRes.label;
    }

    // Persist cleaned street. Only overwrite customer city on strong matches
    // (EXACT/CLEANED/COMPACT_EXACT) — never on FUZZY/CONTAINS from street noise
    // (e.g. "mcb bank katlang" must not rewrite city to TANK).
    const matchedCity = String(result.matchedCity || "").trim();
    const matchReason = String(result.cityMatchReason || "").trim().toUpperCase();
    if (order.shippingAddress) {
      const cleanStreet = buildCleanStreetAddress(order.shippingAddress);
      if (cleanStreet) {
        order.shippingAddress.street = cleanStreet;
        order.shippingAddress.line1 = cleanStreet;
        order.shippingAddress.address = cleanStreet;
      }
      const prevCity = String(order.shippingAddress.city || "").trim();
      const mayPersistCity =
        matchedCity &&
        prevCity !== matchedCity &&
        POSTEX_CITY_PERSIST_REASONS.has(matchReason);
      if (mayPersistCity) {
        order.shippingAddress.city = matchedCity;
      }
      if (matchedCity && prevCity !== matchedCity) {
        if (!Array.isArray(order.timeline)) order.timeline = [];
        order.timeline.push({
          status: "city_mapped",
          title: mayPersistCity ? "City mapped for PostEx" : "PostEx operational city",
          description: mayPersistCity
            ? `Customer city "${prevCity || "—"}" → PostEx "${matchedCity}" (${matchReason || "mapped"})`
            : `Booked PostEx city "${matchedCity}" (${matchReason || "mapped"}); kept customer city "${prevCity || "—"}"`,
          timestamp: new Date(),
          by: "admin",
        });
        order.markModified("timeline");
      }
      order.markModified("shippingAddress");
    }

    applyShipmentToOrder(order, {
      trackingNumber: result.trackingNumber,
      label,
      adminName,
      rebook: Boolean(rebook || existingTracking),
      shipType: result.orderType || body.type,
    });

    const bookedCod = Number.isFinite(Number(result.invoicePayment))
      ? Math.round(Number(result.invoicePayment))
      : null;
    order.postexCodAmount = bookedCod;
    order.postexPieces = Number(result.pieces) || null;
    let codWarning = "";
    if (bookedCod != null && bookedCod !== freshDue) {
      codWarning =
        `PostEx will collect Rs. ${bookedCod.toLocaleString()} but this order still owes ` +
        `Rs. ${freshDue.toLocaleString()}. If that is wrong, cancel and rebook with the right amount.`;
      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({
        status: "postex_cod_mismatch",
        title: "PostEx amount differs from amount due",
        description: `${adminName} booked COD Rs. ${bookedCod} — order total minus advance is Rs. ${freshDue}.`,
        timestamp: new Date(),
        by: "admin",
      });
      order.markModified("timeline");
    }

    await order.save();

    let emailSummary = { trackingEmail: "none", trackingEmailOk: false, trackingEmailError: "" };
    try {
      const emailResults = await dispatchOrderLifecycleEmails(order, {
        prevStatus,
        nextStatus: order.orderStatus,
        prevPayment: order.paymentStatus,
        nextPayment: order.paymentStatus,
        prevTracking: existingTracking,
        nextTracking: String(order.trackingNumber || order.tracking?.number || "").trim(),
      });
      emailSummary = summarizeLifecycleEmailResults(emailResults);
    } catch (e) {
      console.error("[email] postex book:", e?.message || e);
      emailSummary = {
        trackingEmail: "failed",
        trackingEmailOk: false,
        trackingEmailError: e?.message || "Email failed",
      };
    }

    await logActivity({
      user: user.userId,
      userName: adminName,
      action: `Postex shipment booked for ${order.orderNumber}: ${result.trackingNumber}`,
      resource: "Order",
      resourceId: orderId,
      type: "update",
      ip: requestIp(request),
    });

    const total = orderGrandTotal(order);
    return NextResponse.json({
      success: true,
      message: matchedCity && result.cityResolvedFrom && matchedCity !== result.cityResolvedFrom
        ? `Booked with Postex (city mapped: ${result.cityResolvedFrom} → ${matchedCity}).`
        : `Booked with Postex.`,
      trackingNumber: result.trackingNumber,
      orderReference: result.orderReference || "",
      trackingUrl: order.trackingUrl,
      codAmount: bookedCod,
      amountDue: freshDue,
      codWarning,
      matchedCity: matchedCity || "",
      cityResolvedFrom: result.cityResolvedFrom || "",
      label: label ? true : false,
      hasLabel: Boolean(label),
      /** Client opens this to auto-download the shipping slip PDF after booking. */
      labelDownloadUrl: `/api/postex/label?trackingNumber=${encodeURIComponent(result.trackingNumber)}&orderId=${encodeURIComponent(orderId)}&download=1`,
      ...emailSummary,
      order: {
        id: order._id.toString(),
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        trackingNumber: order.trackingNumber,
        courier: order.courier,
        trackingUrl: order.trackingUrl,
        total,
        isCod: !isPrepaidOrder(order),
      },
    });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e.message || "Could not book shipment." },
      { status: 500 }
    );
  }
}
