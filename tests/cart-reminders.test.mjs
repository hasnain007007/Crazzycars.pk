/**
 * Cart recovery reminders: timing rules, browser push helpers, funnel maths, and source checks
 * for the cron, service worker and click tracking.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createECDH, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";

process.env.JWT_SECRET = "test-secret-for-push-keys-0123456789";
delete process.env.WEB_PUSH_VAPID_PUBLIC;
delete process.env.WEB_PUSH_VAPID_PRIVATE;

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

const R = await import(path.join(root, "storecraft-store/lib/cartReminders.js"));
const W = await import(path.join(root, "storecraft-store/lib/webPush.js"));
const F = await import(path.join(root, "storecraft-admin/lib/cartFunnel.js"));

const HOUR = 3600_000;
// 2026-12-12 07:00 UTC = 12:00 in Karachi (outside quiet hours)
const NOON_PK = Date.UTC(2026, 11, 12, 7, 0, 0);
const cfg = R.reminderSettings({});
const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: "x", auth: "y" };
const cart = (over = {}) => ({
  status: "abandoned",
  itemCount: 1,
  lastActivityAt: new Date(NOON_PK - 2 * HOUR),
  push: sub,
  pushReminderCount: 0,
  customer: {},
  reminders: [],
  ...over,
});

test("settings: defaults and clamping", () => {
  assert.deepEqual(cfg.pushStepsHours, [1, 24]);
  assert.equal(cfg.whatsappAuto, false);
  const c = R.reminderSettings({ pushStepsHours: [48, 0.1, 3, 500, 6, 12], quietStartHour: 30, whatsappAfterHours: 999 });
  assert.deepEqual(c.pushStepsHours, [3, 6, 12]);
  assert.equal(c.quietStartHour, 22);
  assert.equal(c.whatsappAfterHours, 48);
});

test("quiet hours are Karachi time and cross midnight", () => {
  assert.equal(R.karachiHour(new Date(NOON_PK)), 12);
  assert.equal(R.inQuietHours(new Date(NOON_PK), cfg), false);
  assert.equal(R.inQuietHours(new Date(Date.UTC(2026, 11, 12, 18, 0)), cfg), true); // 23:00 PK
  assert.equal(R.inQuietHours(new Date(Date.UTC(2026, 11, 12, 2, 0)), cfg), true); // 07:00 PK
  assert.equal(R.inQuietHours(new Date(Date.UTC(2026, 11, 12, 4, 0)), cfg), false); // 09:00 PK
  assert.equal(R.inQuietHours(new Date(NOON_PK), { quietStartHour: 9, quietEndHour: 9 }), false);
});

test("push steps: first after 1h, second after 24h, never twice within 6h", () => {
  assert.equal(R.pushStepDue(cart({ lastActivityAt: new Date(NOON_PK - 30 * 60000) }), cfg, NOON_PK), 0);
  assert.equal(R.pushStepDue(cart(), cfg, NOON_PK), 1);
  assert.equal(R.pushStepDue(cart({ pushReminderCount: 1, lastPushAt: new Date(NOON_PK - HOUR) }), cfg, NOON_PK), 0);
  const old = cart({ lastActivityAt: new Date(NOON_PK - 25 * HOUR) });
  assert.equal(R.pushStepDue({ ...old, pushReminderCount: 1, lastPushAt: new Date(NOON_PK - 2 * HOUR) }, cfg, NOON_PK), 0);
  assert.equal(R.pushStepDue({ ...old, pushReminderCount: 1, lastPushAt: new Date(NOON_PK - 20 * HOUR) }, cfg, NOON_PK), 2);
  assert.equal(R.pushStepDue({ ...old, pushReminderCount: 2 }, cfg, NOON_PK), 0);
});

test("push: nothing for ordered, emptied, unsubscribed, disabled or week-old carts", () => {
  assert.equal(R.pushStepDue(cart({ status: "recovered" }), cfg, NOON_PK), 0);
  assert.equal(R.pushStepDue(cart({ status: "dismissed" }), cfg, NOON_PK), 0);
  assert.equal(R.pushStepDue(cart({ itemCount: 0 }), cfg, NOON_PK), 0);
  assert.equal(R.pushStepDue(cart({ push: null }), cfg, NOON_PK), 0);
  assert.equal(R.pushStepDue(cart(), { ...cfg, pushEnabled: false }, NOON_PK), 0);
  assert.equal(R.pushStepDue(cart({ lastActivityAt: new Date(NOON_PK - 8 * 24 * HOUR) }), cfg, NOON_PK), 0);
});

test("automatic WhatsApp: once, only when on, valid phone, and staff hasn't messaged recently", () => {
  const on = { ...cfg, whatsappAuto: true };
  const withPhone = cart({ customer: { phone: "03001234567", phoneValid: true } });
  assert.equal(R.whatsappDue(withPhone, cfg, NOON_PK), false);
  assert.equal(R.whatsappDue(withPhone, on, NOON_PK), true);
  assert.equal(R.whatsappDue({ ...withPhone, whatsappAutoCount: 1 }, on, NOON_PK), false);
  assert.equal(R.whatsappDue(cart({ customer: { phone: "0300", phoneValid: false } }), on, NOON_PK), false);
  const staff = { ...withPhone, reminders: [{ channel: "whatsapp", sentAt: new Date(NOON_PK - 24 * HOUR) }] };
  assert.equal(R.whatsappDue(staff, on, NOON_PK), false);
  assert.equal(R.whatsappDue({ ...withPhone, lastActivityAt: new Date(NOON_PK - HOUR) }, on, NOON_PK), false);
});

test("emails: typos and fake addresses are skipped", () => {
  for (const ok of ["ali@gmail.com", "a.b+c@company.pk", "x@sub.domain.co.uk"]) assert.equal(R.isSendableEmail(ok), true, ok);
  for (const bad of ["", "guest+123@crazzycars.pk", "ali@gmail", "ali@gmail.c", "ali@gmail.con", "a@example.com", "a b@x.com", "nobody@test"])
    assert.equal(R.isSendableEmail(bad), false, bad);
  assert.equal(R.MAX_EMAIL_FAILURES, 3);
});

test("push keys come from JWT_SECRET, are stable and valid P-256", () => {
  const k = W.vapidKeys();
  assert.ok(k);
  assert.deepEqual(W.vapidKeys(), k);
  const pub = Buffer.from(k.publicKey, "base64url");
  assert.equal(pub.length, 65);
  assert.equal(pub[0], 4);
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(Buffer.from(k.privateKey, "base64url"));
  assert.equal(Buffer.from(ecdh.getPublicKey()).toString("base64url"), k.publicKey);
});

test("web-push accepts the derived keys and encrypts for a real-format subscription", () => {
  const require = createRequire(path.join(root, "storecraft-store/package.json"));
  const webpush = require("web-push");
  const k = W.vapidKeys();
  const client = createECDH("prime256v1");
  client.generateKeys();
  const details = webpush.generateRequestDetails(
    {
      endpoint: "https://fcm.googleapis.com/fcm/send/test",
      keys: { p256dh: client.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") },
    },
    JSON.stringify({ title: "t" }),
    { vapidDetails: { subject: "https://crazzycars.pk", publicKey: k.publicKey, privateKey: k.privateKey } }
  );
  assert.equal(details.method, "POST");
  assert.match(details.headers.Authorization, /^vapid t=.+, k=/);
});

test("only real browser push services are accepted (no calls to arbitrary servers)", () => {
  for (const ok of [
    "https://fcm.googleapis.com/fcm/send/x",
    "https://updates.push.services.mozilla.com/wpush/v2/x",
    "https://web.push.apple.com/x",
    "https://db5p.notify.windows.com/w/?token=x",
  ])
    assert.equal(W.isAllowedPushEndpoint(ok), true, ok);
  for (const bad of [
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://evil.com/fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.com/x",
    "https://169.254.169.254/latest",
    "https://localhost/x",
    "not a url",
  ])
    assert.equal(W.isAllowedPushEndpoint(bad), false, bad);

  const p256dh = createECDH("prime256v1");
  p256dh.generateKeys();
  const good = {
    endpoint: "https://fcm.googleapis.com/fcm/send/abc",
    keys: { p256dh: p256dh.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") },
  };
  assert.ok(W.cleanSubscription(good));
  assert.equal(W.cleanSubscription({ ...good, endpoint: "https://evil.com/x" }), null);
  assert.equal(W.cleanSubscription({ ...good, keys: { p256dh: "short", auth: good.keys.auth } }), null);
  assert.equal(W.cleanSubscription(null), null);
});

test("notification text", () => {
  const a = W.buildCartPushPayload({
    items: [{ name: "Civic X LED headlights" }, { name: "Mats" }],
    subtotal: 18500,
    clickUrl: "https://crazzycars.pk/api/cart/r?t=x",
  });
  assert.equal(a.title, "Your cart is waiting");
  assert.match(a.body, /Civic X LED headlights \+ 1 more · Rs 18,500\. Tap to finish your order\./);
  assert.equal(a.url, "https://crazzycars.pk/api/cart/r?t=x");
  assert.equal(a.tag, "cc-cart");
  const b = W.buildCartPushPayload({ items: [], subtotal: 0, clickUrl: "u", step: 2 });
  assert.equal(b.title, "Still want it?");
  assert.doesNotMatch(JSON.stringify([a, b]), /small/i);
});

test("funnel: counts steps and credits the channel the shopper came back through", () => {
  const t0 = new Date("2026-12-01T10:00:00Z");
  const later = (h) => new Date(t0.getTime() + h * HOUR);
  const { totals, channels } = F.buildCartFunnel([
    // push reminder → clicked → ordered
    {
      status: "recovered",
      itemCount: 0,
      subtotal: 5000,
      push: { endpoint: "e" },
      recoveredAt: later(3),
      reminders: [
        { channel: "push", status: "sent", sentAt: later(1) },
        { channel: "push", status: "clicked", sentAt: later(2) },
      ],
    },
    // reachable by email, reminded, not back
    { status: "abandoned", itemCount: 2, subtotal: 3000, customer: { email: "a@gmail.com" }, reminders: [{ channel: "email", status: "sent", sentAt: later(1) }] },
    // nobody to reach
    { status: "abandoned", itemCount: 1, subtotal: 1000, customer: {}, reminders: [] },
    // ordered on their own
    { status: "recovered", itemCount: 0, subtotal: 2000, customer: { phone: "03001234567" }, recoveredAt: later(1), reminders: [] },
    // empty cart never counts
    { status: "active", itemCount: 0, subtotal: 0, reminders: [] },
  ]);
  assert.deepEqual(
    { added: totals.added, reachable: totals.reachable, reminded: totals.reminded, clicked: totals.clicked, ordered: totals.ordered },
    { added: 4, reachable: 3, reminded: 2, clicked: 1, ordered: 2 }
  );
  assert.equal(totals.orderedAfterReminder, 1);
  assert.equal(totals.value, 11000);
  assert.equal(totals.recoveredValue, 7000);
  const by = Object.fromEntries(channels.map((c) => [c.key, c]));
  assert.deepEqual(by.push, { key: "push", label: "Phone notification", reachable: 1, reminded: 1, clicked: 1, ordered: 1 });
  assert.equal(by.email.reminded, 1);
  assert.equal(by.email.ordered, 0);
  assert.equal(by.whatsapp.reachable, 1);
});

test("store and admin WhatsApp senders are the same code", () => {
  const strip = (s) => s.replace(/^\/\*\*[\s\S]*?\*\/\s*/, "");
  assert.equal(strip(read("storecraft-store/lib/whatsappCloud.js")), strip(read("storecraft-admin/lib/whatsappCloud.js")));
});

test("source checks: cron, service worker, click tracking, cart drawer", () => {
  const cron = read("storecraft-store/app/api/cron/abandoned-carts/route.js");
  assert.match(cron, /CRON_SECRET/);
  assert.match(cron, /inQuietHours/);
  assert.match(cron, /pushStepDue/);
  assert.match(cron, /isSendableEmail/);
  assert.match(cron, /emailFailCount/);
  // Mongoose 9 throws on pipeline updates without this, which stopped the whole cron run.
  for (const m of cron.matchAll(/updateMany\([^;]*?\[\{ \$set[\s\S]*?\);/g)) assert.match(m[0], /updatePipeline: true/);

  const sw = read("storecraft-store/public/sw.js");
  assert.match(sw, /addEventListener\(\s*["']push["']/);
  assert.match(sw, /addEventListener\(\s*["']notificationclick["']/);
  assert.doesNotMatch(sw, /addEventListener\(\s*["']fetch["']/, "no fetch handler: the worker must not cache or intercept pages");

  const r = read("storecraft-store/app/api/cart/r/route.js");
  assert.match(r, /clicked/);
  assert.match(r, /storefrontBaseUrl/);

  const drawer = read("storecraft-store/components/store/CartDrawer.jsx");
  assert.match(drawer, /<CartReminderPrompt/);

  for (const m of ["storecraft-store/lib/models/CartSession.model.js", "storecraft-admin/lib/models/CartSession.model.js"]) {
    const s = read(m);
    assert.match(s, /"push"/, m);
    assert.match(s, /pushReminderCount/, m);
  }
});
