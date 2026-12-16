/**
 * When to ask a customer for a review after delivery (no DB imports, unit-testable).
 * Same file in storecraft-store (sends the emails) and storecraft-admin (shows the queue);
 * tests/review-requests.test.mjs checks they match.
 *
 *   delivered → wait a few days → one email → one reminder if there is still no review
 * Customers without a usable email are asked by staff on WhatsApp (free, one tap each).
 * Everyone gets the same neutral request. Never ask only happy customers (Google policy).
 */
import { isSendableEmail } from "@/lib/sendableEmail";

export const REVIEW_REQUEST_DEFAULTS = Object.freeze({
  enabled: true,
  daysAfterDelivery: 3,
  reminderEnabled: true,
  reminderAfterDays: 6,
});

/** Automatic email only while the order is fresh; older ones stay in the WhatsApp list. */
export const MAX_DAYS_AFTER_DELIVERY = 21;
/** One customer is never asked about two orders within this many days. */
export const SAME_CUSTOMER_GAP_DAYS = 14;
export const MAX_FAILED_SENDS = 3;
/** No emails between these Karachi hours. */
export const QUIET_HOURS = Object.freeze({ quietStartHour: 21, quietEndHour: 10 });

const DAY = 86_400_000;

const clampInt = (v, min, max, d) => {
  const n = Math.round(Number(v));
  return v !== null && v !== "" && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : d;
};

export function reviewRequestSettings(raw) {
  const r = raw || {};
  const d = REVIEW_REQUEST_DEFAULTS;
  return {
    enabled: r.enabled !== false,
    daysAfterDelivery: clampInt(r.daysAfterDelivery, 1, 14, d.daysAfterDelivery),
    reminderEnabled: r.reminderEnabled !== false,
    reminderAfterDays: clampInt(r.reminderAfterDays, 3, 21, d.reminderAfterDays),
  };
}

/** The moment the order was delivered, or null when nobody recorded it. */
export function deliveredDate(order) {
  const direct = order?.deliveredAt ? new Date(order.deliveredAt) : null;
  if (direct && !Number.isNaN(direct.getTime())) return direct;
  const hit = (order?.statusHistory || [])
    .filter((h) => String(h?.status || "").toLowerCase() === "delivered" && h?.changedAt)
    .map((h) => new Date(h.changedAt))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => b - a)[0];
  return hit || null;
}

export function reviewEmailFor(order) {
  const e = String(order?.customer?.email || "").trim().toLowerCase();
  return isSendableEmail(e) ? e : "";
}

/**
 * Where an order is in the review flow:
 *   "reviewed"  the customer left a review
 *   "stopped"   the customer asked us not to send these
 *   "asked"     asked (email or WhatsApp), no review yet
 *   "scheduled" the automatic email will go out (see `dueAt`)
 *   "whatsapp"  staff should ask on WhatsApp (no email, email failed, or too old for the email)
 *   "none"      not delivered
 */
export function reviewRequestState(order, cfg, now = Date.now()) {
  if (String(order?.orderStatus || "").toLowerCase() !== "delivered" || order?.isDemo) return { state: "none" };
  const rr = order.reviewRequest || {};
  if (rr.reviewedAt) return { state: "reviewed", at: rr.reviewedAt };
  if (rr.optedOutAt) return { state: "stopped", at: rr.optedOutAt };
  if (order.reviewRequestedAt) return { state: "asked", at: order.reviewRequestedAt };
  const delivered = deliveredDate(order);
  const age = delivered ? now - delivered.getTime() : Infinity;
  if (
    cfg.enabled &&
    reviewEmailFor(order) &&
    (Number(rr.failCount) || 0) < MAX_FAILED_SENDS &&
    age <= MAX_DAYS_AFTER_DELIVERY * DAY
  ) {
    return { state: "scheduled", dueAt: new Date(delivered.getTime() + cfg.daysAfterDelivery * DAY) };
  }
  return { state: "whatsapp" };
}

/** Which automatic email is due now: "first", "reminder" or "" for none. */
export function reviewEmailDue(order, cfg, now = Date.now()) {
  if (!cfg.enabled || !reviewEmailFor(order)) return "";
  const rr = order.reviewRequest || {};
  if (rr.lastTriedAt && !rr.emailAt && now - new Date(rr.lastTriedAt).getTime() < DAY) return "";
  const s = reviewRequestState(order, cfg, now);
  if (s.state === "scheduled") return now >= s.dueAt.getTime() ? "first" : "";
  if (s.state !== "asked" || !cfg.reminderEnabled) return "";
  // Remind only after our own email, once, and not if staff already followed up on WhatsApp.
  if (!rr.emailAt || rr.reminderAt || rr.whatsappAt) return "";
  const since = now - new Date(rr.emailAt).getTime();
  return since >= cfg.reminderAfterDays * DAY && since <= (cfg.reminderAfterDays + 14) * DAY ? "reminder" : "";
}

/** "Ali Raza" → "Ali R." (shown in public next to the review). */
export function publicReviewerName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length || /^(guest|customer|test)$/i.test(parts[0])) return "";
  const last = parts.length > 1 ? [...parts[parts.length - 1]][0] : "";
  return last ? `${parts[0]} ${last.toUpperCase()}.` : parts[0];
}
