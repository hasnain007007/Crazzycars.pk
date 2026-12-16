/**
 * Asking delivered customers for a review.
 * GET → settings, counts and the orders of the last 60 days, grouped by what happens next
 *       (rules in lib/reviewRequests.js; the website's scheduled task sends the emails)
 * PUT → save the settings
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Order from "@/lib/models/Order.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { withoutDemo } from "@/lib/orderDemoFilter";
import { normalizeWhatsAppPhone } from "@/lib/pkPhone";
import {
  MAX_DAYS_AFTER_DELIVERY,
  SAME_CUSTOMER_GAP_DAYS,
  deliveredDate,
  reviewEmailFor,
  reviewRequestSettings,
  reviewRequestState,
} from "@/lib/reviewRequests";

export const dynamic = "force-dynamic";

const DAYS = 60;
const DAY = 86_400_000;
const GROUPS = ["whatsapp", "scheduled", "asked", "reviewed", "stopped"];

async function readSettings() {
  const doc = await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).select("reviewRequests").lean();
  return reviewRequestSettings(doc?.reviewRequests);
}

export async function GET(request) {
  const denied = denyUnlessCapability(await getRequestUser(request), "canManageContent");
  if (denied) return denied;
  try {
    await dbConnect();
    const now = Date.now();
    const since = new Date(now - DAYS * DAY);
    const [cfg, orders] = await Promise.all([
      readSettings(),
      Order.find(withoutDemo({ orderStatus: "delivered", $or: [{ deliveredAt: { $gte: since } }, { deliveredAt: null, updatedAt: { $gte: since } }] }))
        .select("orderNumber orderStatus isDemo customer.name customer.firstName customer.lastName customer.email customer.phone shippingAddress.city shippingAddress.phone items.name items.quantity deliveredAt statusHistory reviewRequestedAt reviewRequest")
        .sort({ deliveredAt: -1 })
        .limit(1000)
        .lean(),
    ]);

    const counts = Object.fromEntries(GROUPS.map((g) => [g, 0]));
    const totals = { delivered: orders.length, asked: 0, opened: 0, reviewed: 0 };
    const rows = [];
    // The sender looks at the customer, not only the order: no second request within two weeks,
    // and none at all after "don't ask me again".
    const lastAsked = new Map();
    const optedOut = new Set();
    for (const o of orders) {
      const email = reviewEmailFor(o);
      if (!email) continue;
      if (o.reviewRequest?.optedOutAt) optedOut.add(email);
      const at = o.reviewRequestedAt ? new Date(o.reviewRequestedAt).getTime() : 0;
      if (at > (lastAsked.get(email) || 0)) lastAsked.set(email, at);
    }
    for (const o of orders) {
      let s = reviewRequestState(o, cfg, now);
      let waitUntil = null;
      if (s.state === "scheduled" || s.state === "whatsapp") {
        const email = reviewEmailFor(o);
        if (email && optedOut.has(email)) s = { state: "stopped" };
        else if (s.state === "scheduled" && lastAsked.has(email)) {
          const until = lastAsked.get(email) + SAME_CUSTOMER_GAP_DAYS * DAY;
          const tooLate = deliveredDate(o).getTime() + MAX_DAYS_AFTER_DELIVERY * DAY;
          if (until > now) waitUntil = new Date(Math.min(until, tooLate));
        }
      }
      if (!(s.state in counts)) continue;
      counts[s.state] += 1;
      const rr = o.reviewRequest || {};
      if (o.reviewRequestedAt) totals.asked += 1;
      if (rr.openedAt) totals.opened += 1;
      if (rr.reviewedAt) totals.reviewed += 1;
      const phone = String(o.shippingAddress?.phone || o.customer?.phone || "").trim();
      rows.push({
        id: String(o._id),
        orderNumber: o.orderNumber,
        name: [o.customer?.firstName, o.customer?.lastName].filter(Boolean).join(" ") || o.customer?.name || "Customer",
        city: o.shippingAddress?.city || "",
        phone: normalizeWhatsAppPhone(phone).ok ? phone : "",
        hasEmail: Boolean(reviewEmailFor(o)),
        item: o.items?.[0]?.name || "",
        moreItems: Math.max(0, (o.items?.length || 0) - 1),
        deliveredAt: deliveredDate(o),
        state: s.state,
        dueAt: s.dueAt || null,
        waitUntil,
        emailAt: rr.emailAt || null,
        reminderAt: rr.reminderAt || null,
        whatsappAt: rr.whatsappAt || (o.reviewRequestedAt && !rr.emailAt ? o.reviewRequestedAt : null),
        openedAt: rr.openedAt || null,
        reviewedAt: rr.reviewedAt || null,
        emailFailed: Boolean(rr.failCount),
      });
    }
    return NextResponse.json({ success: true, days: DAYS, settings: cfg, counts, totals, rows });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message || "Could not load review requests." }, { status: 500 });
  }
}

export async function PUT(request) {
  const denied = denyUnlessCapability(await getRequestUser(request), "canManageContent");
  if (denied) return denied;
  try {
    await dbConnect();
    const cfg = reviewRequestSettings(await request.json().catch(() => ({})));
    await Settings.updateOne({ singletonKey: SETTINGS_SINGLETON_KEY }, { $set: { reviewRequests: cfg } }, { upsert: true });
    return NextResponse.json({ success: true, settings: cfg });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message || "Could not save." }, { status: 500 });
  }
}
