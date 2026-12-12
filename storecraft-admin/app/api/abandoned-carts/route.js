/**
 * GET /api/abandoned-carts/route.js — remove bad cross-app import
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import CartSession from "@/lib/models/CartSession.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { markIdleCartsAbandoned, serializeCartSession } from "@/lib/abandonedCart";
import { phoneForStorage } from "@/lib/pkPhone";
import { attachOrderTotals } from "@/lib/cartOrderTotals";
import { csvResponse, csvDate } from "@/lib/csvExport";
import { rangeStart } from "@/lib/cartListRange";

export const dynamic = "force-dynamic";

/** Reminder times in hours after the shopper leaves: up to 3, 0.5 h – 7 days, ascending. */
function cleanSteps(v) {
  const list = (Array.isArray(v) ? v : [1, 24])
    .map(Number)
    .filter((h) => Number.isFinite(h) && h >= 0.5 && h <= 168)
    .sort((a, b) => a - b)
    .slice(0, 3);
  return list.length ? list : [1, 24];
}

function clampHour(v, d) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : d;
}

export async function GET(request) {
  try {
    const user = await getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;

    await dbConnect();
    const { searchParams } = new URL(request.url);
    const status = String(searchParams.get("status") || "abandoned").trim();
    const q = String(searchParams.get("q") || "").trim();
    const contact = String(searchParams.get("contact") || "all").trim(); // all | with_phone | missing | to_follow_up
    const sort = String(searchParams.get("sort") || "priority").trim(); // priority | recent | value
    const range = String(searchParams.get("range") || "any").trim();
    const wantCsv = searchParams.get("format") === "csv";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20));
    const skip = (page - 1) * limit;

    // Promote idle active carts so the Abandoned tab works without relying on Coolify cron alone.
    const settingsForMark =
      (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY })
        .select("abandonedCart")
        .lean()) || null;
    if (settingsForMark?.abandonedCart?.enabled !== false) {
      await markIdleCartsAbandoned(CartSession, {
        abandonAfterMinutes: settingsForMark?.abandonedCart?.abandonAfterMinutes,
      }).catch((err) => console.error("[abandoned-carts] markIdle:", err?.message || err));
    }

    const filter = {};
    if (status && status !== "all") filter.status = status;
    // Active / Abandoned: only carts with ≥1 item (empty sync rows are noise).
    if (status === "active" || status === "abandoned") filter.itemCount = { $gt: 0 };
    const phonePresent = {
      $or: [
        { "customer.phone": { $exists: true, $nin: [null, ""] } },
        { "shippingAddress.phone": { $exists: true, $nin: [null, ""] } },
      ],
    };
    const phoneMissing = {
      $and: [
        { $or: [{ "customer.phone": { $exists: false } }, { "customer.phone": "" }, { "customer.phone": null }] },
        {
          $or: [
            { "shippingAddress.phone": { $exists: false } },
            { "shippingAddress.phone": "" },
            { "shippingAddress.phone": null },
          ],
        },
      ],
    };
    // Not yet messaged on WhatsApp from admin (reminders log).
    const notMessaged = { "reminders.channel": { $ne: "whatsapp" } };
    const andParts = [];
    if (contact === "with_phone") andParts.push(phonePresent);
    else if (contact === "missing") andParts.push(phoneMissing);
    else if (contact === "to_follow_up") andParts.push(phonePresent, notMessaged);
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      andParts.push({
        $or: [
          { "customer.name": rx },
          { "customer.email": rx },
          { "customer.phone": rx },
          { "shippingAddress.street": rx },
          { "shippingAddress.city": rx },
          { "shippingAddress.state": rx },
          { "shippingAddress.phone": rx },
          { "shippingAddress.name": rx },
          { customerId: rx },
          { sessionId: rx },
        ],
      });
    }
    const since = rangeStart(range);
    if (since) filter.lastActivityAt = { $gte: since };
    if (andParts.length) filter.$and = andParts;

    if (wantCsv) {
      const all = await CartSession.find(filter).sort({ lastActivityAt: -1 }).limit(5000).lean();
      await attachOrderTotals(all);
      const headers = ["Name", "Phone", "Email", "City", "Status", "Stage", "Items", "Value", "Last active", "WhatsApp sent", "Emails sent", "Order"];
      return csvResponse(
        "abandoned-carts",
        headers,
        all.map((c) => ({
          Name: c.customer?.name || c.shippingAddress?.name || "",
          Phone: c.customer?.phone || c.shippingAddress?.phone || "",
          Email: /^guest\+/i.test(String(c.customer?.email || "")) ? "" : c.customer?.email || "",
          City: c.shippingAddress?.city || "",
          Status: c.status || "",
          Stage: c.checkoutStage || "",
          Items: (c.items || []).map((i) => `${i.name} x${i.quantity}`).join("; "),
          Value: Math.round(c.status === "recovered" && c.orderTotal > 0 ? c.orderTotal : Number(c.subtotal) || 0),
          "Last active": csvDate(c.lastActivityAt),
          "WhatsApp sent": (c.reminders || []).filter((r) => r.channel === "whatsapp").length,
          "Emails sent": Number(c.emailReminderCount) || 0,
          Order: c.convertedOrderNumber || "",
        }))
      );
    }

    const abandonedBase = { status: "abandoned", itemCount: { $gt: 0 } };
    // "Hot first": phone & not messaged → phone & messaged → no phone; then furthest stage, newest.
    const listQuery =
      sort === "recent" || sort === "value"
        ? CartSession.find(filter)
            .sort(sort === "value" ? { subtotal: -1, lastActivityAt: -1 } : { lastActivityAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean()
        : CartSession.aggregate([
            { $match: filter },
            {
              $addFields: {
                _phoneLen: {
                  $strLenCP: {
                    $toString: {
                      $ifNull: [
                        { $cond: [{ $gt: [{ $strLenCP: { $ifNull: ["$customer.phone", ""] } }, 0] }, "$customer.phone", "$shippingAddress.phone"] },
                        "",
                      ],
                    },
                  },
                },
                _messaged: { $cond: [{ $in: ["whatsapp", { $ifNull: ["$reminders.channel", []] }] }, 1, 0] },
                _stage: {
                  $switch: {
                    branches: [
                      { case: { $eq: ["$checkoutStage", "checkout_confirm"] }, then: 5 },
                      { case: { $eq: ["$checkoutStage", "checkout_payment"] }, then: 4 },
                      { case: { $eq: ["$checkoutStage", "checkout_details"] }, then: 3 },
                      { case: { $eq: ["$checkoutStage", "cart"] }, then: 2 },
                    ],
                    default: 1,
                  },
                },
              },
            },
            { $addFields: { _hasPhone: { $cond: [{ $gte: ["$_phoneLen", 10] }, 1, 0] } } },
            // 0 = phone, not messaged yet · 1 = phone, already messaged · 2 = no phone (can't act)
            {
              $addFields: {
                _bucket: {
                  $cond: [{ $eq: ["$_hasPhone", 1] }, { $cond: [{ $eq: ["$_messaged", 1] }, 1, 0] }, 2],
                },
              },
            },
            { $sort: { _bucket: 1, _stage: -1, lastActivityAt: -1 } },
            { $skip: skip },
            { $limit: limit },
            { $project: { _phoneLen: 0, _messaged: 0, _stage: 0, _hasPhone: 0, _bucket: 0 } },
          ]);

    const [rows, total, statsAgg, withPhone, missingContact, toFollowUp] = await Promise.all([
      listQuery,
      CartSession.countDocuments(filter),
      CartSession.aggregate([
        {
          $group: {
            _id: "$status",
            count: {
              $sum: {
                $cond: [
                  {
                    $or: [{ $ne: ["$status", "active"] }, { $gt: ["$itemCount", 0] }],
                  },
                  1,
                  0,
                ],
              },
            },
            value: { $sum: "$subtotal" },
          },
        },
      ]),
      CartSession.countDocuments({ ...abandonedBase, ...phonePresent }),
      CartSession.countDocuments({ ...abandonedBase, ...phoneMissing }),
      CartSession.countDocuments({ ...abandonedBase, $and: [phonePresent, notMessaged] }),
    ]);
    await attachOrderTotals(rows);
    const recoveredCarts = await CartSession.find({ status: "recovered" })
      .select("status convertedOrderId convertedOrderNumber")
      .limit(5000)
      .lean();
    await attachOrderTotals(recoveredCarts);
    const recoveredValue = recoveredCarts.reduce((n, c) => n + (Number(c.orderTotal) || 0), 0);

    const stats = {
      active: 0,
      abandoned: 0,
      recovered: 0,
      dismissed: 0,
      abandonedValue: 0,
      withPhone,
      missingContact,
      toFollowUp,
      recoveredValue: Math.round(recoveredValue),
    };
    for (const row of statsAgg) {
      const key = row._id;
      if (key && key in stats) stats[key] = row.count;
      if (key === "abandoned") stats.abandonedValue = Math.round((row.value || 0) * 100) / 100;
    }

    const settingsDoc =
      (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY })
        .select("abandonedCart notifications.emailAbandonedCart")
        .lean()) || null;

    return NextResponse.json({
      success: true,
      carts: rows.map((r) => ({ ...serializeCartSession(r), orderTotal: r.orderTotal ?? null })),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      stats,
      settings: {
        ...(settingsDoc?.abandonedCart || {}),
        emailAbandonedCart: settingsDoc?.notifications?.emailAbandonedCart !== false,
      },
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const user = await getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;

    const body = await request.json().catch(() => ({}));
    await dbConnect();

    if (body.settings && typeof body.settings === "object") {
      const s = body.settings;
      await Settings.findOneAndUpdate(
        { singletonKey: SETTINGS_SINGLETON_KEY },
        {
          $set: {
            "abandonedCart.enabled": s.enabled !== false,
            "abandonedCart.abandonAfterMinutes": Math.max(15, Number(s.abandonAfterMinutes) || 60),
            "abandonedCart.maxEmailReminders": Math.max(0, Math.min(5, Number(s.maxEmailReminders) ?? 2)),
            "abandonedCart.reminderIntervalHours": Math.max(1, Number(s.reminderIntervalHours) || 24),
            "abandonedCart.pushEnabled": s.pushEnabled !== false,
            "abandonedCart.pushStepsHours": cleanSteps(s.pushStepsHours),
            "abandonedCart.whatsappAuto": s.whatsappAuto === true,
            "abandonedCart.whatsappAfterHours": Math.max(0.5, Math.min(48, Number(s.whatsappAfterHours) || 2)),
            "abandonedCart.quietStartHour": clampHour(s.quietStartHour, 22),
            "abandonedCart.quietEndHour": clampHour(s.quietEndHour, 9),
            "notifications.emailAbandonedCart": s.emailAbandonedCart !== false,
          },
        },
        { upsert: true }
      );
      return NextResponse.json({ success: true, saved: "settings" });
    }

    if (Array.isArray(body.ids)) {
      const ids = [...new Set(body.ids.map((x) => String(x || "").trim()).filter((x) => /^[a-f0-9]{24}$/i.test(x)))].slice(0, 200);
      const bulk = String(body.action || "").trim();
      if (!ids.length || !["dismiss", "reopen"].includes(bulk)) {
        return NextResponse.json({ success: false, error: "Pick carts and an action" }, { status: 400 });
      }
      // Never touch carts that already became orders.
      const res =
        bulk === "dismiss"
          ? await CartSession.updateMany({ _id: { $in: ids }, status: { $ne: "recovered" } }, { $set: { status: "dismissed" } })
          : await CartSession.updateMany({ _id: { $in: ids }, status: "dismissed" }, { $set: { status: "abandoned" } });
      return NextResponse.json({ success: true, updated: res.modifiedCount || 0 });
    }

    const id = String(body.id || "").trim();
    const action = String(body.action || "").trim();
    if (!id || !action) {
      return NextResponse.json({ success: false, error: "id and action required" }, { status: 400 });
    }

    const doc = await CartSession.findById(id);
    if (!doc) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    }

    if (action === "dismiss") {
      doc.status = "dismissed";
      await doc.save();
    } else if (action === "reopen") {
      doc.status = "abandoned";
      doc.abandonedAt = doc.abandonedAt || new Date();
      await doc.save();
    } else if (action === "mark-recovered") {
      doc.status = "recovered";
      doc.recoveredAt = new Date();
      await doc.save();
    } else if (action === "log-whatsapp") {
      doc.reminders.push({
        channel: "whatsapp",
        sentAt: new Date(),
        status: "sent",
        note: "Opened WhatsApp from admin",
      });
      await doc.save();
    } else if (action === "set-contact") {
      // Allow staff to attach phone/email/address for guest carts so recover + convert work.
      doc.customer = doc.customer || {};
      doc.shippingAddress = doc.shippingAddress || {};
      if (body.phone != null) {
        const stored = phoneForStorage(body.phone);
        if (stored.phone) {
          doc.customer.phone = stored.phone;
          doc.customer.phoneValid = Boolean(stored.phoneValid);
          doc.customer.phoneRaw = stored.phoneRaw || "";
          doc.shippingAddress.phone = stored.phone;
        }
      }
      if (body.email != null) {
        const email = String(body.email || "").trim().toLowerCase();
        if (email && email.includes("@")) {
          doc.customer.email = email;
          doc.shippingAddress.email = email;
        }
      }
      if (body.name != null) {
        const name = String(body.name || "").trim();
        if (name) {
          doc.customer.name = name;
          doc.shippingAddress.name = name;
        }
      }
      if (body.street != null || body.address != null) {
        const street = String(body.street || body.address || "").trim();
        if (street) doc.shippingAddress.street = street;
      }
      if (body.city != null) {
        const city = String(body.city || "").trim();
        if (city) doc.shippingAddress.city = city;
      }
      if (body.state != null || body.province != null) {
        const state = String(body.state || body.province || "").trim();
        if (state) doc.shippingAddress.state = state;
      }
      if (body.zip != null) {
        const zip = String(body.zip || "").trim();
        if (zip) doc.shippingAddress.zip = zip;
      }
      doc.markModified("customer");
      doc.markModified("shippingAddress");
      await doc.save();
    } else {
      return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
    }

    return NextResponse.json({ success: true, cart: serializeCartSession(doc) });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}
