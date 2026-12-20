/**
 * Bulk update order status or payment for many orders at once.
 */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { logActivity } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Order from "@/lib/models/Order.model";
import { ORDER_STATUS_TIMELINE_TITLES } from "@/lib/orderStatusTimeline";
import { requestIp } from "@/lib/requestIp";
import { dispatchOrderLifecycleEmails } from "@/lib/customerLifecycleEmail";
import { assertCodAdvanceAllowsStatus } from "@/lib/codAdvanceGate";
import { applyCancelStock } from "@/lib/orderStock";

const MAX_IDS = 100;

function titleCaseStatus(s) {
  if (!s) return "";
  return String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function PUT(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;
    await dbConnect();

    const body = await request.json().catch(() => ({}));
    const action = body.action;
    const value = body.value;
    const rawIds = Array.isArray(body.orderIds) ? body.orderIds : [];
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 2000) : "";

    if (action !== "updateStatus" && action !== "updatePayment" && action !== "addTags") {
      return NextResponse.json({ success: false, error: "Invalid action." }, { status: 400 });
    }

    const orderIds = rawIds
      .map((id) => String(id || "").trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .slice(0, MAX_IDS);

    if (!orderIds.length) {
      return NextResponse.json({ success: false, error: "No valid order ids." }, { status: 400 });
    }

    const adminName = user.name || "Admin";
    let updated = 0;
    const skipped = [];

    if (action === "updateStatus") {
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
      if (!allowed.includes(value)) {
        return NextResponse.json({ success: false, error: "Invalid order status." }, { status: 400 });
      }
      for (const id of orderIds) {
        const order = await Order.findById(id);
        if (!order) continue;
        if (order.orderStatus === value) continue;
        const statusGate = assertCodAdvanceAllowsStatus(order, value);
        if (!statusGate.ok) {
          skipped.push({ id, orderNumber: order.orderNumber, error: statusGate.error });
          continue;
        }
        const prevStatus = order.orderStatus;
        const prevPayment = order.paymentStatus;
        const prevTracking = String(order.trackingNumber || order.tracking?.number || "").trim();
        order.orderStatus = value;
        order.statusHistory.push({
          status: value,
          changedBy: adminName,
          changedAt: new Date(),
          note: note || "Bulk update by admin",
        });
        const statusInfo = ORDER_STATUS_TIMELINE_TITLES[value] || { title: value, description: "" };
        if (!Array.isArray(order.timeline)) order.timeline = [];
        order.timeline.push({
          status: value,
          title: statusInfo.title,
          description: statusInfo.description,
          timestamp: new Date(),
          by: "admin",
        });
        order.markModified("timeline");
        await applyCancelStock(order, prevStatus, value);
        await order.save();
        try {
          await dispatchOrderLifecycleEmails(order, {
            prevStatus,
            nextStatus: order.orderStatus,
            prevPayment,
            nextPayment: order.paymentStatus,
            prevTracking,
            nextTracking: prevTracking,
          });
        } catch (e) {
          console.error("[email] bulk status:", e?.message || e);
        }
        updated += 1;
      }
    } else if (action === "addTags") {
      const incoming = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t || "").trim().toLowerCase().slice(0, 40)).filter(Boolean)
        : typeof value === "string"
          ? [value.trim().toLowerCase().slice(0, 40)].filter(Boolean)
          : [];
      if (!incoming.length) {
        return NextResponse.json({ success: false, error: "Provide at least one tag." }, { status: 400 });
      }
      for (const id of orderIds) {
        const order = await Order.findById(id);
        if (!order) continue;
        const set = new Set([...(order.tags || []).map((t) => String(t).toLowerCase()), ...incoming]);
        order.tags = [...set].slice(0, 20);
        order.markModified("tags");
        if (!Array.isArray(order.timeline)) order.timeline = [];
        order.timeline.push({
          status: order.orderStatus,
          title: "Tags added",
          description: incoming.join(", "),
          timestamp: new Date(),
          by: adminName,
        });
        await order.save();
        updated += 1;
      }
    } else {
      const allowedPay = ["unpaid", "paid", "refunded", "partial"];
      if (!allowedPay.includes(value)) {
        return NextResponse.json({ success: false, error: "Invalid payment status." }, { status: 400 });
      }
      for (const id of orderIds) {
        const order = await Order.findById(id);
        if (!order) continue;
        if (order.paymentStatus === value) continue;
        const prevPayment = order.paymentStatus;
        order.paymentStatus = value;
        await order.save();
        try {
          await dispatchOrderLifecycleEmails(order, {
            prevStatus: order.orderStatus,
            nextStatus: order.orderStatus,
            prevPayment,
            nextPayment: order.paymentStatus,
            prevTracking: String(order.trackingNumber || order.tracking?.number || "").trim(),
            nextTracking: String(order.trackingNumber || order.tracking?.number || "").trim(),
          });
        } catch (e) {
          console.error("[email] bulk payment:", e?.message || e);
        }
        updated += 1;
      }
    }

    const label = titleCaseStatus(value);
    await logActivity({
      user: user.userId,
      userName: adminName,
      action:
        action === "updateStatus"
          ? `Bulk updated ${updated} orders to ${label}`
          : action === "addTags"
            ? `Bulk tagged ${updated} orders`
            : `Bulk updated payment on ${updated} orders to ${label}`,
      resource: "Order",
      resourceId: "bulk",
      details: { count: updated, action, value, tags: body.tags, orderIds },
      type: "update",
      ip: requestIp(request),
    });

    return NextResponse.json({
      success: true,
      updated,
      skipped: skipped.length ? skipped : undefined,
      error: skipped.length
        ? `${skipped.length} order(s) skipped — COD advance unpaid.`
        : undefined,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Bulk update failed." },
      { status: 500 }
    );
  }
}
