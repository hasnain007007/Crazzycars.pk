/**
 * Sends the automatic review emails. Called from /api/cron/abandoned-carts (the task that already
 * runs every ~30 minutes) and from /api/cron/review-requests.
 * Each order is claimed in the database before sending, so two runs at once can never email twice.
 */
import Order from "@/lib/models/Order.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { sendEmail } from "@/lib/email";
import { inQuietHours } from "@/lib/cartReminders";
import { storefrontBaseUrl } from "@/lib/abandonedCart";
import { orderReviewProducts } from "@/lib/orderReviewProducts";
import { buildReviewRequestEmail } from "@/lib/reviewRequestEmail";
import { buildReviewRequestUrl, signReviewRequestToken } from "@/lib/reviewRequestToken";
import {
  MAX_DAYS_AFTER_DELIVERY,
  MAX_FAILED_SENDS,
  QUIET_HOURS,
  SAME_CUSTOMER_GAP_DAYS,
  reviewEmailDue,
  reviewEmailFor,
  reviewRequestSettings,
} from "@/lib/reviewRequests";

const DAY = 86_400_000;
/** Bookkeeping must not look like an order change (some lists use updatedAt). */
const QUIET = { timestamps: false };

async function loadSettings() {
  const doc =
    (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).select("reviewRequests").lean()) ||
    (await Settings.findOne({}).select("reviewRequests").lean());
  return reviewRequestSettings(doc?.reviewRequests);
}

/** They said "don't ask again", or we asked them about another order very recently. */
async function skipThisCustomer(order, email, now) {
  return Boolean(
    await Order.exists({
      _id: { $ne: order._id },
      "customer.email": { $in: [email, String(order.customer?.email || "")] },
      $or: [
        { "reviewRequest.optedOutAt": { $ne: null } },
        { reviewRequestedAt: { $gte: new Date(now - SAME_CUSTOMER_GAP_DAYS * DAY) } },
      ],
    })
  );
}

export async function runReviewRequests({ now = Date.now(), limit = 15 } = {}) {
  const out = { sent: 0, reminders: 0, failed: 0 };
  const cfg = await loadSettings();
  if (!cfg.enabled) return { ...out, skipped: "off" };
  if (!String(process.env.RESEND_API_KEY || "").trim()) return { ...out, skipped: "email not set up" };
  if (inQuietHours(new Date(now), QUIET_HOURS)) return { ...out, skipped: "quiet hours" };

  const base = {
    orderStatus: "delivered",
    isDemo: { $ne: true },
    "customer.email": { $regex: /.+@.+/ },
    "reviewRequest.reviewedAt": null,
    "reviewRequest.optedOutAt": null,
  };
  const fields = "orderNumber orderStatus isDemo items customer deliveredAt statusHistory reviewRequestedAt reviewRequest";
  const oldest = new Date(now - MAX_DAYS_AFTER_DELIVERY * DAY);
  const fresh = await Order.find({
    ...base,
    reviewRequestedAt: null,
    "reviewRequest.failCount": { $not: { $gte: MAX_FAILED_SENDS } },
    $or: [
      { deliveredAt: { $gte: oldest, $lte: new Date(now - cfg.daysAfterDelivery * DAY) } },
      { deliveredAt: null, updatedAt: { $gte: oldest } },
    ],
  })
    .select(fields)
    .sort({ deliveredAt: 1 })
    .limit(200)
    .lean();
  const reminders = cfg.reminderEnabled
    ? await Order.find({
        ...base,
        "reviewRequest.emailAt": { $lte: new Date(now - cfg.reminderAfterDays * DAY) },
        "reviewRequest.reminderAt": null,
        "reviewRequest.whatsappAt": null,
      })
        .select(fields)
        .sort({ "reviewRequest.emailAt": -1 })
        .limit(100)
        .lean()
    : [];

  for (const order of [...fresh, ...reminders]) {
    if (out.sent + out.reminders >= limit) break;
    const step = reviewEmailDue(order, cfg, now);
    if (!step) continue;
    const email = reviewEmailFor(order);
    if (step === "first" && (await skipThisCustomer(order, email, now))) continue;
    const token = signReviewRequestToken(String(order._id));
    if (!token) return { ...out, skipped: "no link secret" };
    const products = await orderReviewProducts(order);
    if (!products.length) continue;

    const stamp = new Date(now);
    const claimed = await Order.findOneAndUpdate(
      step === "first"
        ? { _id: order._id, orderStatus: "delivered", reviewRequestedAt: null, "reviewRequest.optedOutAt": null }
        : {
            _id: order._id,
            orderStatus: "delivered",
            "reviewRequest.reminderAt": null,
            "reviewRequest.whatsappAt": null,
            "reviewRequest.reviewedAt": null,
            "reviewRequest.optedOutAt": null,
          },
      {
        $set:
          step === "first"
            ? { reviewRequestedAt: stamp, "reviewRequest.lastTriedAt": stamp }
            : { "reviewRequest.reminderAt": stamp },
      },
      QUIET
    );
    if (!claimed) continue;

    const site = storefrontBaseUrl();
    const { subject, html } = buildReviewRequestEmail({
      order,
      products,
      step,
      reviewUrl: buildReviewRequestUrl(site, String(order._id)),
      stopUrl: `${site}/review/${order._id}/stop?t=${encodeURIComponent(token)}`,
    });
    const res = await sendEmail({ to: email, subject, html });
    const ok = Boolean(res?.success);
    const history = {
      emailHistory: {
        type: step === "first" ? "review_request" : "review_reminder",
        subject,
        to: email,
        sentAt: new Date(),
        status: ok ? "sent" : "failed",
      },
    };
    if (ok) {
      if (step === "first") out.sent += 1;
      else out.reminders += 1;
      await Order.updateOne(
        { _id: order._id },
        { $push: history, ...(step === "first" ? { $set: { "reviewRequest.emailAt": new Date(now) } } : {}) },
        QUIET
      );
      continue;
    }
    out.failed += 1;
    const lastError = String(res?.error || "send failed").slice(0, 160);
    await Order.updateOne(
      { _id: order._id },
      step === "first"
        ? // Put it back; it is tried again tomorrow and moves to the WhatsApp list after 3 tries.
          {
            $push: history,
            $inc: { "reviewRequest.failCount": 1 },
            $set: { reviewRequestedAt: null, "reviewRequest.lastError": lastError },
          }
        : { $push: history, $set: { "reviewRequest.lastError": lastError } },
      QUIET
    );
    // Two failures before anything worked means the email service is down, not the addresses.
    if (out.failed >= 2 && out.sent + out.reminders === 0) return { ...out, stopped: lastError };
  }
  return out;
}
