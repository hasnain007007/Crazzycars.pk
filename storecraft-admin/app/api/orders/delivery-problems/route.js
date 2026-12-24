/**
 * Delivery problems: parcels the courier could not deliver, or that are going back.
 *
 * GET  /api/orders/delivery-problems?view=open|replied|closed|all&days=30
 *      → { problems, funnel, reasons, customerReasons, couriers }
 * POST /api/orders/delivery-problems
 *      { action: "prepare", orderIds }            → WhatsApp links with the right message
 *      { action: "messaged", orderId }            → note that staff sent the message
 *      { action: "staff", orderId, staffAction, note? } → reattempt | return | resolved
 *      { action: "reason", orderId, reason }      → why the customer did not take it
 *      { action: "close" | "reopen", orderId }
 * Nothing here sends a message by itself: staff press send in WhatsApp.
 */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Order from "@/lib/models/Order.model";
import { withoutDemo } from "@/lib/orderDemoFilter";
import { orderGrandTotal } from "@/lib/orderFormat";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";
import { storefrontTrackingUrl } from "@/lib/publicTracking";
import { whatsappSendUrl } from "@/lib/whatsappLink";
import { logActivity } from "@/lib/auth";
import { buildDeliveryReplyUrl } from "@/lib/deliveryReplyLink";
import {
  ISSUE_TYPES,
  NOT_WANTED_REASONS,
  STAFF_ACTIONS,
  buildDeliveryIssueMessage,
  codAmountDue,
  issueLabel,
  replySummary,
} from "@/lib/deliveryIssue";

export const dynamic = "force-dynamic";

const MAX_IDS = 50;
const LIST_LIMIT = 300;

function customerPhone(order) {
  return String(order?.shippingAddress?.phone || order?.customer?.phone || "").trim();
}

function toWaDigits(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 11) d = `92${d.slice(1)}`;
  if (d.startsWith("3") && d.length === 10) d = `92${d}`;
  return d.length >= 11 ? d : "";
}

function courierName(order) {
  const c = String(order.courier || order.tracking?.carrier || "").trim();
  if (/postex/i.test(c)) return "PostEx";
  if (/run/i.test(c)) return "Run Courier";
  return c || "Courier";
}

function serialize(o) {
  const issue = o.deliveryIssue || {};
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    createdAt: o.createdAt,
    orderStatus: o.orderStatus,
    customerName: o.shippingAddress?.name || o.customer?.name || "",
    phone: customerPhone(o),
    city: o.shippingAddress?.city || "",
    total: orderGrandTotal(o),
    codDue: codAmountDue(o),
    courier: courierName(o),
    trackingNumber: o.trackingNumber || o.tracking?.number || "",
    lastStatus: o.tracking?.lastStatus || "",
    lastStatusAt: o.tracking?.lastStatusAt || null,
    issue: {
      open: Boolean(issue.open),
      type: issue.type || "",
      label: issueLabel(issue),
      tone: ISSUE_TYPES[issue.type]?.tone || "slate",
      stage: issue.stage || "",
      cause: issue.cause || "",
      reason: issue.reason || "",
      latest: issue.latest || "",
      attempts: Number(issue.attempts) || 0,
      at: issue.at || issue.detectedAt || null,
      detectedAt: issue.detectedAt || null,
      reattempting: Boolean(issue.reattempting),
      messagedAt: issue.messagedAt || null,
      messageCount: Number(issue.messageCount) || 0,
      lastMessagedAt: issue.lastMessagedAt || null,
      reply: issue.customerReply || null,
      replyText: replySummary(issue.customerReply),
      needsReview: Boolean(issue.needsReview),
      staffAction: issue.staffAction || null,
      notWantedReason: issue.notWantedReason || issue.customerReply?.reason || "",
      resolution: issue.resolution || "",
    },
  };
}

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

export async function GET(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canViewOrders");
    if (denied) return denied;

    const sp = new URL(request.url).searchParams;
    const view = String(sp.get("view") || "open");
    const days = Math.min(365, Math.max(7, Number(sp.get("days")) || 30));
    const since = new Date(Date.now() - days * 864e5);

    await dbConnect();
    const issueFilter =
      view === "closed"
        ? { "deliveryIssue.open": false }
        : view === "replied"
          ? { "deliveryIssue.open": true, "deliveryIssue.customerReply.choice": { $exists: true } }
          : view === "all"
            ? { "deliveryIssue.type": { $exists: true } }
            : { "deliveryIssue.open": true };

    const fields =
      "orderNumber createdAt orderStatus customer shippingAddress items pricing total paymentMethod payment postexCodAmount courier tracking trackingNumber deliveryIssue";
    const problems = await Order.find(withoutDemo({ ...issueFilter, createdAt: { $gte: since } }))
      .select(fields)
      .sort({ "deliveryIssue.detectedAt": -1 })
      .limit(LIST_LIMIT)
      .lean();

    // Funnel: every shipped order placed in the window.
    const shippedMatch = withoutDemo({
      createdAt: { $gte: since },
      $or: [{ trackingNumber: { $nin: [null, ""] } }, { "tracking.number": { $nin: [null, ""] } }],
      orderStatus: { $in: ["shipped", "delivered", "returned", "disputed", "processing", "packed", "confirmed"] },
    });
    const [funnelRow] = await Order.aggregate([
      { $match: shippedMatch },
      {
        $group: {
          _id: null,
          shipped: { $sum: 1 },
          delivered: { $sum: { $cond: [{ $eq: ["$orderStatus", "delivered"] }, 1, 0] } },
          returned: { $sum: { $cond: [{ $eq: ["$orderStatus", "returned"] }, 1, 0] } },
          onTheWay: { $sum: { $cond: [{ $in: ["$orderStatus", ["shipped", "processing", "packed", "confirmed"]] }, 1, 0] } },
          hadProblem: { $sum: { $cond: [{ $ifNull: ["$deliveryIssue.type", false] }, 1, 0] } },
          savedAfterProblem: {
            $sum: {
              $cond: [{ $and: [{ $ifNull: ["$deliveryIssue.type", false] }, { $eq: ["$orderStatus", "delivered"] }] }, 1, 0],
            },
          },
          openProblems: { $sum: { $cond: [{ $eq: ["$deliveryIssue.open", true] }, 1, 0] } },
        },
      },
    ]);
    const f = funnelRow || { shipped: 0, delivered: 0, returned: 0, onTheWay: 0, hadProblem: 0, savedAfterProblem: 0, openProblems: 0 };
    const funnel = {
      days,
      shipped: f.shipped,
      onTheWay: f.onTheWay,
      delivered: f.delivered,
      returned: f.returned,
      hadProblem: f.hadProblem,
      savedAfterProblem: f.savedAfterProblem,
      openProblems: f.openProblems,
      deliveryRate: pct(f.delivered, f.delivered + f.returned),
      problemRate: pct(f.hadProblem, f.shipped),
    };

    const withIssue = withoutDemo({ createdAt: { $gte: since }, "deliveryIssue.type": { $exists: true } });
    const reasonRows = await Order.aggregate([
      { $match: withIssue },
      {
        $project: {
          why: {
            $cond: [
              { $in: ["$deliveryIssue.type", ["return_started", "returned"]] },
              { $ifNull: [{ $cond: [{ $eq: ["$deliveryIssue.cause", ""] }, null, "$deliveryIssue.cause"] }, "$deliveryIssue.type"] },
              "$deliveryIssue.type",
            ],
          },
          delivered: { $eq: ["$orderStatus", "delivered"] },
          returned: { $eq: ["$orderStatus", "returned"] },
        },
      },
      { $group: { _id: "$why", n: { $sum: 1 }, delivered: { $sum: { $cond: ["$delivered", 1, 0] } }, returned: { $sum: { $cond: ["$returned", 1, 0] } } } },
      { $sort: { n: -1 } },
    ]);
    const reasons = reasonRows.map((r) => ({
      type: r._id,
      label: ISSUE_TYPES[r._id]?.label || "Other",
      count: r.n,
      delivered: r.delivered,
      returned: r.returned,
    }));

    const custRows = await Order.aggregate([
      { $match: withIssue },
      { $project: { r: { $ifNull: ["$deliveryIssue.notWantedReason", "$deliveryIssue.customerReply.reason"] } } },
      { $match: { r: { $nin: [null, ""] } } },
      { $group: { _id: "$r", n: { $sum: 1 } } },
      { $sort: { n: -1 } },
    ]);
    const customerReasons = custRows.map((r) => ({ reason: r._id, label: NOT_WANTED_REASONS[r._id] || r._id, count: r.n }));

    const courierRows = await Order.aggregate([
      { $match: shippedMatch },
      {
        $group: {
          _id: { $ifNull: ["$courier", ""] },
          shipped: { $sum: 1 },
          delivered: { $sum: { $cond: [{ $eq: ["$orderStatus", "delivered"] }, 1, 0] } },
          returned: { $sum: { $cond: [{ $eq: ["$orderStatus", "returned"] }, 1, 0] } },
          problems: { $sum: { $cond: [{ $ifNull: ["$deliveryIssue.type", false] }, 1, 0] } },
        },
      },
      { $sort: { shipped: -1 } },
    ]);
    const merged = new Map();
    for (const r of courierRows) {
      const name = courierName({ courier: r._id });
      const m = merged.get(name) || { courier: name, shipped: 0, delivered: 0, returned: 0, problems: 0 };
      m.shipped += r.shipped;
      m.delivered += r.delivered;
      m.returned += r.returned;
      m.problems += r.problems;
      merged.set(name, m);
    }
    const couriers = [...merged.values()].map((c) => ({ ...c, deliveryRate: pct(c.delivered, c.delivered + c.returned) }));

    return NextResponse.json({
      success: true,
      problems: problems.map(serialize),
      funnel,
      reasons,
      customerReasons,
      couriers,
    });
  } catch (err) {
    console.error("[delivery-problems] GET", err);
    return NextResponse.json({ success: false, error: "Could not load delivery problems." }, { status: 500 });
  }
}

function validId(v) {
  const id = String(v || "").trim();
  return mongoose.Types.ObjectId.isValid(id) ? id : "";
}

export async function POST(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");
    await dbConnect();

    if (action === "prepare") {
      const ids = [...new Set((Array.isArray(body.orderIds) ? body.orderIds : []).map(validId).filter(Boolean))].slice(0, MAX_IDS);
      if (!ids.length) return NextResponse.json({ success: false, error: "Select at least one order." }, { status: 400 });
      const orders = await Order.find({ _id: { $in: ids } })
        .select("orderNumber shippingAddress customer items paymentMethod payment postexCodAmount courier tracking trackingNumber deliveryIssue orderStatus")
        .lean();
      const base = getStorefrontBaseUrl();
      const results = orders.map((o) => {
        const phone = toWaDigits(customerPhone(o));
        if (!o.deliveryIssue?.type) return { orderId: String(o._id), orderNumber: o.orderNumber, skipped: true, error: "No delivery problem on this order" };
        if (!phone) return { orderId: String(o._id), orderNumber: o.orderNumber, skipped: true, error: "No valid phone number" };
        const tn = o.trackingNumber || o.tracking?.number || "";
        const message = buildDeliveryIssueMessage(o, o.deliveryIssue, {
          replyUrl: buildDeliveryReplyUrl(base, o._id),
          trackUrl: tn ? storefrontTrackingUrl(tn) : "",
          courier: courierName(o),
        });
        return { orderId: String(o._id), orderNumber: o.orderNumber, phone, message, waUrl: whatsappSendUrl(phone, message) };
      });
      return NextResponse.json({ success: true, results });
    }

    const id = validId(body.orderId);
    if (!id) return NextResponse.json({ success: false, error: "Order not found." }, { status: 400 });
    const order = await Order.findById(id).select("orderNumber orderStatus timeline deliveryIssue").exec();
    if (!order?.deliveryIssue?.type) {
      return NextResponse.json({ success: false, error: "This order has no delivery problem." }, { status: 404 });
    }
    const issue = { ...order.deliveryIssue };
    const now = new Date();
    const who = user.name || user.email || "Staff";
    let timelineTitle = "";
    let timelineText = "";

    if (action === "messaged") {
      issue.messagedAt = now;
      issue.lastMessagedAt = now;
      issue.messageCount = (Number(issue.messageCount) || 0) + 1;
      issue.messagedBy = who;
      timelineTitle = "Customer messaged about delivery";
      timelineText = `WhatsApp message opened by ${who}`;
    } else if (action === "staff") {
      const staffAction = String(body.staffAction || "");
      if (!STAFF_ACTIONS[staffAction]) return NextResponse.json({ success: false, error: "Unknown action." }, { status: 400 });
      issue.staffAction = { action: staffAction, note: String(body.note || "").slice(0, 300), by: who, at: now };
      issue.needsReview = false;
      if (staffAction === "resolved" || staffAction === "return") {
        issue.open = false;
        issue.resolvedAt = now;
        issue.resolution = staffAction;
      }
      timelineTitle = STAFF_ACTIONS[staffAction];
      timelineText = `${who}${issue.staffAction.note ? `: ${issue.staffAction.note}` : ""}`;
    } else if (action === "reason") {
      const reason = String(body.reason || "");
      if (reason && !NOT_WANTED_REASONS[reason]) return NextResponse.json({ success: false, error: "Unknown reason." }, { status: 400 });
      issue.notWantedReason = reason;
      timelineTitle = "Reason noted";
      timelineText = reason ? NOT_WANTED_REASONS[reason] : "Reason cleared";
    } else if (action === "close" || action === "reopen") {
      issue.open = action === "reopen";
      issue.needsReview = false;
      if (action === "close") {
        issue.resolvedAt = now;
        issue.resolution = issue.resolution || "closed";
      }
      timelineTitle = action === "close" ? "Delivery problem closed" : "Delivery problem reopened";
      timelineText = who;
    } else {
      return NextResponse.json({ success: false, error: "Unknown action." }, { status: 400 });
    }

    order.deliveryIssue = issue;
    order.markModified("deliveryIssue");
    if (timelineTitle) {
      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({ status: order.orderStatus, title: timelineTitle, description: timelineText, timestamp: now, by: "staff" });
      order.markModified("timeline");
    }
    await order.save({ validateModifiedOnly: true });
    await logActivity({
      user: user.id || user._id || null,
      userName: who,
      action: `Delivery problem ${order.orderNumber}: ${timelineTitle}`,
      resource: "order",
      resourceId: id,
      details: { action, staffAction: body.staffAction, reason: body.reason },
    });
    return NextResponse.json({ success: true, issue: serialize({ ...order.toObject(), deliveryIssue: issue }).issue });
  } catch (err) {
    console.error("[delivery-problems] POST", err);
    return NextResponse.json({ success: false, error: "Could not save." }, { status: 500 });
  }
}
