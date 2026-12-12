/**
 * When to remind someone about a cart they left (no DB imports, unit-testable).
 *
 * Channels, in the order a shopper usually becomes reachable:
 *   push      — browser notification; works even when we have no phone or email
 *   whatsapp  — automatic template message, only when the Meta WhatsApp API is set up
 *   email     — existing reminder emails (see /api/cron/abandoned-carts)
 * Nothing is sent once the cart is ordered (status "recovered") or emptied.
 */

export const REMINDER_DEFAULTS = Object.freeze({
  pushEnabled: true,
  /** Hours after the shopper's last activity for each browser notification. */
  pushStepsHours: [1, 24],
  whatsappAuto: false,
  whatsappAfterHours: 2,
  /** No notifications or WhatsApp between these Karachi hours (22:00 – 09:00). */
  quietStartHour: 22,
  quietEndHour: 9,
  /** Older carts are not worth a first nudge. */
  maxCartAgeDays: 7,
});

const HOUR = 3600_000;

export function reminderSettings(abandonedCart = {}) {
  const a = abandonedCart || {};
  const steps = (Array.isArray(a.pushStepsHours) ? a.pushStepsHours : REMINDER_DEFAULTS.pushStepsHours)
    .map(Number)
    .filter((h) => Number.isFinite(h) && h >= 0.5 && h <= 24 * 7)
    .sort((x, y) => x - y)
    .slice(0, 3);
  const hour = (v, d) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 23 ? Number(v) : d);
  return {
    pushEnabled: a.pushEnabled !== false,
    pushStepsHours: steps.length ? steps : [...REMINDER_DEFAULTS.pushStepsHours],
    whatsappAuto: a.whatsappAuto === true,
    whatsappAfterHours: Math.max(0.5, Math.min(48, Number(a.whatsappAfterHours) || REMINDER_DEFAULTS.whatsappAfterHours)),
    quietStartHour: hour(a.quietStartHour, REMINDER_DEFAULTS.quietStartHour),
    quietEndHour: hour(a.quietEndHour, REMINDER_DEFAULTS.quietEndHour),
    maxCartAgeDays: REMINDER_DEFAULTS.maxCartAgeDays,
  };
}

/** Hour of the day (0–23) in Pakistan. */
export function karachiHour(date = new Date()) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", hourCycle: "h23" }).format(date));
}

/** True during the quiet window. Handles windows that cross midnight (22 → 9). */
export function inQuietHours(date, { quietStartHour = 22, quietEndHour = 9 } = {}) {
  if (quietStartHour === quietEndHour) return false;
  const h = karachiHour(date);
  return quietStartHour < quietEndHour
    ? h >= quietStartHour && h < quietEndHour
    : h >= quietStartHour || h < quietEndHour;
}

function stillOpen(cart, now, cfg) {
  if (!cart || cart.status === "recovered" || cart.status === "dismissed") return false;
  if (!(Number(cart.itemCount) > 0)) return false;
  const last = new Date(cart.lastActivityAt || 0).getTime();
  if (!last) return false;
  return now - last <= cfg.maxCartAgeDays * 24 * HOUR;
}

/**
 * Which browser notification is due now: 1, 2, … or 0 for none.
 * Steps count from the last time the shopper did something in their cart.
 */
export function pushStepDue(cart, cfg, now = Date.now()) {
  if (!cfg.pushEnabled || !cart?.push?.endpoint) return 0;
  if (!stillOpen(cart, now, cfg)) return 0;
  const sent = Number(cart.pushReminderCount) || 0;
  if (sent >= cfg.pushStepsHours.length) return 0;
  const idleHours = (now - new Date(cart.lastActivityAt).getTime()) / HOUR;
  if (idleHours < cfg.pushStepsHours[sent]) return 0;
  // Never two notifications within 6 hours (e.g. a late first one right before the second).
  const lastPush = cart.lastPushAt ? new Date(cart.lastPushAt).getTime() : 0;
  if (lastPush && now - lastPush < 6 * HOUR) return 0;
  return sent + 1;
}

/** One automatic WhatsApp per cart, and none if staff already messaged them recently. */
export function whatsappDue(cart, cfg, now = Date.now()) {
  if (!cfg.whatsappAuto) return false;
  if (!stillOpen(cart, now, cfg)) return false;
  if (!cart.customer?.phoneValid || String(cart.customer?.phone || "").replace(/\D/g, "").length < 11) return false;
  if ((Number(cart.whatsappAutoCount) || 0) > 0) return false;
  const recentManual = (cart.reminders || []).some(
    (r) => r.channel === "whatsapp" && now - new Date(r.sentAt).getTime() < 3 * 24 * HOUR
  );
  if (recentManual) return false;
  const idleHours = (now - new Date(cart.lastActivityAt).getTime()) / HOUR;
  return idleHours >= cfg.whatsappAfterHours;
}

const FAKE_DOMAINS = /(^|\.)(example\.(com|org|net)|test|invalid|localhost|mailinator\.com)$/i;

/** A real-looking address we can actually email (rejects typos like "@gmail" or "@gmail.c"). */
export function isSendableEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e || e.startsWith("guest+") || e.length > 160) return false;
  const m = /^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.([a-z]{2,24}))$/.exec(e);
  if (!m) return false;
  const domain = m[1];
  if (FAKE_DOMAINS.test(domain)) return false;
  if (/^(gmail|yahoo|hotmail|outlook)\.(c|co|cm|om|con)$/.test(domain)) return false;
  return true;
}

/** Stop trying an address after this many failed sends. */
export const MAX_EMAIL_FAILURES = 3;
