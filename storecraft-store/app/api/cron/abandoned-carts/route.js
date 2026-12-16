/**
 * GET /api/cron/abandoned-carts — runs every ~30 min (Coolify scheduled task).
 *   1. mark idle carts abandoned, prune empty ones
 *   2. browser-notification reminders (Web Push)     — lib/cartReminders.js decides timing
 *   3. automatic WhatsApp (only if switched on in admin AND the Meta API is set up)
 *   4. email reminders (existing; now stops on bad addresses instead of retrying forever)
 *   5. review requests for delivered orders            — lib/reviewRequestRunner.js
 * Nothing goes out for ordered carts, and no notification / WhatsApp at night (Karachi).
 * Auth: Authorization: Bearer $CRON_SECRET
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import CartSession from "@/lib/models/CartSession.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { sendEmail } from "@/lib/email";
import {
  buildAbandonedCartEmail,
  hasContact,
  markIdleCartsAbandoned,
  reminderClickUrl,
  resolveAbandonedCartSettings,
} from "@/lib/abandonedCart";
import {
  MAX_EMAIL_FAILURES,
  inQuietHours,
  isSendableEmail,
  pushStepDue,
  reminderSettings,
  whatsappDue,
} from "@/lib/cartReminders";
import { buildCartPushPayload, sendWebPush, vapidKeys } from "@/lib/webPush";
import { buildCartReminderPayload, sendWhatsAppTemplate, whatsappCloudConfig } from "@/lib/whatsappCloud";
import { normalizeWhatsAppPhone } from "@/lib/pkPhone";
import { absoluteMediaUrl } from "@/lib/mobile/absoluteMediaUrl";
import { runReviewRequests } from "@/lib/reviewRequestRunner";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY = 24 * 60 * 60 * 1000;
const OPEN = { $in: ["active", "abandoned"] };

function resolveCronSecret() {
  return String(process.env.CRON_SECRET || process.env.REVALIDATE_SECRET || "").trim();
}

function authorized(request) {
  const secret = resolveCronSecret();
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  return header === `Bearer ${secret}`;
}

/** Add one entry to a cart's reminder log, keeping only the latest 100. */
const logReminder = (entry) => ({ reminders: { $each: [{ sentAt: new Date(), ...entry }], $slice: -100 } });

function safeImage(src) {
  try {
    const url = absoluteMediaUrl(src);
    return /^https:\/\//.test(url || "") ? url : "";
  } catch {
    return "";
  }
}

async function sendPushReminders(rc, now) {
  const out = { sent: 0, failed: 0, gone: 0 };
  if (!rc.pushEnabled || !vapidKeys()) return { ...out, skipped: "off" };
  if (inQuietHours(new Date(now), rc)) return { ...out, skipped: "quiet hours" };

  const carts = await CartSession.find({
    "push.endpoint": { $gt: "" },
    status: OPEN,
    itemCount: { $gt: 0 },
    pushReminderCount: { $lt: rc.pushStepsHours.length },
    lastActivityAt: { $gte: new Date(now - rc.maxCartAgeDays * DAY) },
  })
    .select("push items subtotal itemCount status lastActivityAt pushReminderCount lastPushAt recoveryToken")
    .limit(300)
    .lean();

  for (const cart of carts) {
    const step = pushStepDue(cart, rc, now);
    if (!step || !cart.recoveryToken) continue;
    const payload = buildCartPushPayload({
      items: cart.items,
      subtotal: cart.subtotal,
      step,
      clickUrl: reminderClickUrl(cart.recoveryToken, "push", step),
      imageUrl: safeImage(cart.items?.[0]?.image),
    });
    const res = await sendWebPush(cart.push, payload);
    // Count the step either way so one bad send is never retried every 30 minutes.
    const $set = { pushReminderCount: step, lastPushAt: new Date() };
    if (res.ok) {
      out.sent += 1;
      await CartSession.updateOne({ _id: cart._id }, { $set, $push: logReminder({ channel: "push", status: "sent", note: `step ${step}` }) });
    } else {
      if (res.gone) {
        out.gone += 1;
        $set.push = { endpoint: "", p256dh: "", auth: "", subscribedAt: null };
      } else out.failed += 1;
      await CartSession.updateOne(
        { _id: cart._id },
        { $set, $push: logReminder({ channel: "push", status: "failed", note: res.gone ? "notifications turned off in browser" : String(res.error || "").slice(0, 120) }) }
      );
    }
  }
  return out;
}

async function sendWhatsAppReminders(rc, now) {
  const out = { sent: 0, failed: 0 };
  const cfg = whatsappCloudConfig();
  if (!rc.whatsappAuto) return { ...out, skipped: "off" };
  if (!cfg.configured) return { ...out, skipped: "WhatsApp API not set up" };
  if (inQuietHours(new Date(now), rc)) return { ...out, skipped: "quiet hours" };

  const carts = await CartSession.find({
    status: OPEN,
    itemCount: { $gt: 0 },
    "customer.phoneValid": true,
    whatsappAutoCount: { $in: [0, null] },
    lastActivityAt: { $gte: new Date(now - rc.maxCartAgeDays * DAY), $lte: new Date(now - rc.whatsappAfterHours * 3600_000) },
  })
    .sort({ lastActivityAt: -1 })
    .limit(25)
    .lean();

  const phonesDone = new Set();
  for (const cart of carts) {
    if (!whatsappDue(cart, rc, now)) continue;
    const wa = normalizeWhatsAppPhone(cart.customer?.phone || "");
    if (!wa.ok || !wa.waDigits || phonesDone.has(wa.waDigits)) continue;
    phonesDone.add(wa.waDigits);
    const name = String(cart.customer?.name || "").trim().split(/\s+/)[0] || "there";
    const payload = buildCartReminderPayload(
      { toDigits: wa.waDigits, name, items: cart.items, subtotal: cart.subtotal, recoveryToken: cart.recoveryToken },
      cfg
    );
    const res = await sendWhatsAppTemplate(payload, cfg);
    await CartSession.updateOne(
      { _id: cart._id },
      {
        $set: { whatsappAutoCount: 1 },
        $push: logReminder({
          channel: "whatsapp",
          status: res.ok ? "sent" : "failed",
          note: res.ok ? "automatic (WhatsApp API)" : `automatic failed: ${String(res.error || "").slice(0, 100)}`,
        }),
      }
    );
    if (res.ok) out.sent += 1;
    else {
      out.failed += 1;
      // The first failure is almost always setup (token / template); don't hammer Meta.
      if (out.sent === 0) return { ...out, stopped: String(res.error || "").slice(0, 120) };
    }
  }
  return out;
}

async function sendEmailReminders(cfg) {
  const out = { emailsSent: 0, emailsFailed: 0, emailsSkipped: 0 };
  const reminderMs = Math.max(1, Number(cfg.reminderIntervalHours) || 24) * 60 * 60 * 1000;
  const maxReminders = Math.max(0, Math.min(5, Number(cfg.maxEmailReminders) ?? 2));
  if (cfg.emailEnabled === false || maxReminders <= 0) return out;

  const candidates = await CartSession.find({
    status: "abandoned",
    itemCount: { $gt: 0 },
    emailReminderCount: { $lt: maxReminders },
    emailFailCount: { $not: { $gte: MAX_EMAIL_FAILURES } },
    "customer.email": { $regex: /.+@.+/ },
    $or: [{ lastEmailReminderAt: null }, { lastEmailReminderAt: { $lte: new Date(Date.now() - reminderMs) } }],
  })
    .sort({ abandonedAt: 1 })
    .limit(40);

  for (const cart of candidates) {
    const email = String(cart.customer?.email || "").trim().toLowerCase();
    if (!isSendableEmail(email) || !hasContact(cart.customer)) {
      // A typo'd or fake address: note it once and stop (it used to be retried every run).
      out.emailsSkipped += 1;
      await CartSession.updateOne(
        { _id: cart._id },
        { $set: { emailFailCount: MAX_EMAIL_FAILURES }, $push: logReminder({ channel: "email", status: "failed", note: "email address looks wrong; not retrying" }) }
      );
      continue;
    }

    const { subject, html } = buildAbandonedCartEmail({ cart, storeName: cfg.storeName, storePhone: cfg.storePhone });
    const result = await sendEmail({ to: email, subject, html });
    if (result?.success) {
      const n = (cart.emailReminderCount || 0) + 1;
      await CartSession.updateOne(
        { _id: cart._id },
        { $set: { emailReminderCount: n, lastEmailReminderAt: new Date() }, $push: logReminder({ channel: "email", status: "sent", note: `reminder #${n}` }) }
      );
      out.emailsSent += 1;
    } else {
      await CartSession.updateOne(
        { _id: cart._id },
        {
          $inc: { emailFailCount: 1 },
          // Wait a full interval before trying again.
          $set: { lastEmailReminderAt: new Date() },
          $push: logReminder({ channel: "email", status: "failed", note: String(result?.error || "send failed").slice(0, 160) }),
        }
      );
      out.emailsFailed += 1;
    }
  }
  return out;
}

/** Separate job that shares this schedule: it must never stop the cart reminders. */
async function reviewRequests() {
  try {
    return await runReviewRequests();
  } catch (error) {
    console.error("[review-requests]", error?.message || error);
    return { error: "failed" };
  }
}

export async function GET(request) {
  try {
    if (!authorized(request)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();
    const cfg = await resolveAbandonedCartSettings(Settings, SETTINGS_SINGLETON_KEY);
    if (cfg.enabled === false) {
      return NextResponse.json({ success: true, skipped: true, reason: "disabled", reviews: await reviewRequests() });
    }
    const rc = reminderSettings(cfg);
    const now = Date.now();

    // 1) Mark idle carts with items as abandoned (guest carts included)
    const markResult = await markIdleCartsAbandoned(CartSession, { abandonAfterMinutes: cfg.abandonAfterMinutes });

    // 1b) Prune empty active noise (itemCount=0) idle > 48h — keeps admin metrics clean.
    //     (Includes a subscription that never got items: there is nothing to remind about.)
    const pruneResult = await CartSession.deleteMany({
      status: "active",
      itemCount: 0,
      lastActivityAt: { $lte: new Date(now - 2 * DAY) },
    });

    // 1c) Trim reminder logs that grew huge from the old endless email retries.
    await CartSession.updateMany({ "reminders.150": { $exists: true } }, [{ $set: { reminders: { $slice: ["$reminders", -100] } } }], {
      updatePipeline: true, // Mongoose 9 refuses array (pipeline) updates without this
    });

    const push = await sendPushReminders(rc, now);
    const whatsapp = await sendWhatsAppReminders(rc, now);
    const email = await sendEmailReminders(cfg);
    const reviews = await reviewRequests();

    return NextResponse.json({
      success: true,
      markedAbandoned: markResult.modifiedCount || 0,
      prunedEmptyActive: pruneResult.deletedCount || 0,
      push,
      whatsapp,
      ...email,
      reviews,
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message || "Cron failed." }, { status: 500 });
  }
}
