/**
 * One-button WhatsApp recovery via the WhatsApp Business Platform (Cloud API).
 *
 * GET  → { configured, eligible, template, limit }  (for the button label / setup panel)
 * POST → { confirm: true }  sends the approved cart template to every eligible cart:
 *        abandoned, has items, valid mobile, not yet messaged on WhatsApp, active in the last
 *        14 days. One message per phone number (duplicates are marked too). Max 50 per click.
 *        Stops immediately if the first send fails (bad token / template) — no failure spam.
 * Successful sends are logged as WhatsApp reminders, so carts leave the "To follow up" queue.
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import CartSession from "@/lib/models/CartSession.model";
import { normalizeWhatsAppPhone } from "@/lib/pkPhone";
import { buildCartReminderPayload, sendWhatsAppTemplate, whatsappCloudConfig } from "@/lib/whatsappCloud";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BULK_LIMIT = 50;
const RECENT_DAYS = 14;

function eligibleFilter() {
  return {
    status: "abandoned",
    itemCount: { $gt: 0 },
    "reminders.channel": { $ne: "whatsapp" },
    lastActivityAt: { $gte: new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000) },
    $or: [
      { "customer.phone": { $exists: true, $nin: [null, ""] } },
      { "shippingAddress.phone": { $exists: true, $nin: [null, ""] } },
    ],
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function GET(request) {
  const user = await getRequestUser(request);
  const denied = denyUnlessCapability(user, "canManageOrders");
  if (denied) return denied;
  await dbConnect();
  const cfg = whatsappCloudConfig();
  const eligible = await CartSession.countDocuments(eligibleFilter());
  return NextResponse.json({
    success: true,
    configured: cfg.configured,
    template: cfg.template,
    eligible,
    limit: BULK_LIMIT,
  });
}

export async function POST(request) {
  const user = await getRequestUser(request);
  const denied = denyUnlessCapability(user, "canManageOrders");
  if (denied) return denied;

  const body = await request.json().catch(() => ({}));
  if (body?.confirm !== true) {
    return NextResponse.json({ success: false, error: "Confirmation required." }, { status: 400 });
  }
  const cfg = whatsappCloudConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      { success: false, error: "WhatsApp API is not set up yet.", configured: false },
      { status: 400 }
    );
  }

  await dbConnect();
  const carts = await CartSession.find(eligibleFilter())
    .sort({ lastActivityAt: -1 })
    .limit(BULK_LIMIT * 3)
    .lean();

  const byPhone = new Map(); // waDigits → [cart, ...] (first = newest)
  let invalid = 0;
  for (const c of carts) {
    const raw = String(c.customer?.phone || c.shippingAddress?.phone || "");
    const wa = normalizeWhatsAppPhone(raw);
    if (!wa.ok || !wa.waDigits) {
      invalid += 1;
      continue;
    }
    if (!byPhone.has(wa.waDigits)) byPhone.set(wa.waDigits, []);
    byPhone.get(wa.waDigits).push(c);
  }

  const targets = [...byPhone.entries()].slice(0, BULK_LIMIT);
  let sent = 0;
  const failed = [];
  for (let i = 0; i < targets.length; i += 1) {
    const [waDigits, group] = targets[i];
    const cart = group[0];
    const name = String(cart.customer?.name || cart.shippingAddress?.name || "").trim().split(/\s+/)[0] || "there";
    const payload = buildCartReminderPayload(
      { toDigits: waDigits, name, items: cart.items, subtotal: cart.subtotal, recoveryToken: cart.recoveryToken },
      cfg
    );
    const res = await sendWhatsAppTemplate(payload, cfg);
    if (res.ok) {
      sent += 1;
      await CartSession.updateMany(
        { _id: { $in: group.map((g) => g._id) } },
        {
          $push: {
            reminders: {
              channel: "whatsapp",
              sentAt: new Date(),
              status: "sent",
              note: `Sent via WhatsApp API${res.messageId ? ` (${res.messageId})` : ""}`,
            },
          },
        }
      );
    } else {
      failed.push({ phone: waDigits.replace(/\d(?=\d{4})/g, "•"), error: res.error });
      // First message failed → almost certainly token / template / number setup. Stop here.
      if (i === 0) {
        return NextResponse.json({
          success: false,
          stopped: true,
          sent,
          failed,
          error: `WhatsApp API rejected the first message: ${res.error}`,
        });
      }
    }
    await sleep(150);
  }

  const remaining = Math.max(0, byPhone.size - targets.length);
  return NextResponse.json({ success: true, sent, failed, skippedInvalidPhone: invalid, remaining });
}
