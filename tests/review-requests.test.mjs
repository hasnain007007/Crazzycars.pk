/** Automatic review requests after delivery: timing, who gets asked, and the safety rules. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MAX_FAILED_SENDS,
  deliveredDate,
  publicReviewerName,
  reviewEmailDue,
  reviewRequestSettings,
  reviewRequestState,
} from "../storecraft-store/lib/reviewRequests.js";
import { isSendableEmail } from "../storecraft-store/lib/sendableEmail.js";
import { buildReviewRequestEmail } from "../storecraft-store/lib/reviewRequestEmail.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const DAY = 86_400_000;
const now = Date.parse("2026-12-16T08:00:00Z");
const ago = (d) => new Date(now - d * DAY);
const cfg = reviewRequestSettings();
const order = (over = {}) => ({
  orderNumber: "ORD-1",
  orderStatus: "delivered",
  deliveredAt: ago(4),
  customer: { name: "Ali Raza", email: "ali.raza@crazzycars.pk" },
  ...over,
});

test("admin and website use the same rules", () => {
  for (const f of ["reviewRequests.js", "sendableEmail.js"]) {
    assert.equal(read(`storecraft-store/lib/${f}`), read(`storecraft-admin/lib/${f}`), f);
  }
});

test("settings: sensible defaults, and odd input cannot cause spam", () => {
  assert.deepEqual(cfg, { enabled: true, daysAfterDelivery: 3, reminderEnabled: true, reminderAfterDays: 6 });
  const odd = reviewRequestSettings({ daysAfterDelivery: 0, reminderAfterDays: -5 });
  assert.equal(odd.daysAfterDelivery, 1);
  assert.equal(odd.reminderAfterDays, 3);
  assert.equal(reviewRequestSettings({ daysAfterDelivery: "" }).daysAfterDelivery, 3);
});

test("first email: only after the wait, only for delivered orders with a real address", () => {
  assert.equal(reviewEmailDue(order(), cfg, now), "first");
  assert.equal(reviewEmailDue(order({ deliveredAt: ago(2) }), cfg, now), "");
  assert.equal(reviewEmailDue(order({ orderStatus: "returned" }), cfg, now), "");
  assert.equal(reviewEmailDue(order({ isDemo: true }), cfg, now), "");
  assert.equal(reviewEmailDue(order({ customer: { email: "guest+923001234567@crazzycars.pk" } }), cfg, now), "");
  assert.equal(reviewEmailDue(order(), { ...cfg, enabled: false }, now), "");
});

test("old, unknown-date and email-less orders go to the WhatsApp list instead", () => {
  assert.equal(reviewRequestState(order({ deliveredAt: ago(40) }), cfg, now).state, "whatsapp");
  assert.equal(reviewRequestState(order({ deliveredAt: null }), cfg, now).state, "whatsapp");
  assert.equal(reviewRequestState(order({ customer: {} }), cfg, now).state, "whatsapp");
  assert.equal(reviewRequestState(order({ reviewRequest: { failCount: MAX_FAILED_SENDS } }), cfg, now).state, "whatsapp");
});

test("delivery date falls back to the status history", () => {
  const o = order({ deliveredAt: null, statusHistory: [{ status: "shipped", changedAt: ago(9) }, { status: "delivered", changedAt: ago(5) }] });
  assert.equal(deliveredDate(o).getTime(), ago(5).getTime());
  assert.equal(reviewEmailDue(o, cfg, now), "first");
});

test("one reminder at most, never after a review, an opt-out or a WhatsApp message", () => {
  const asked = (rr, over = {}) => order({ deliveredAt: ago(12), reviewRequestedAt: ago(7), reviewRequest: { emailAt: ago(7), ...rr }, ...over });
  assert.equal(reviewEmailDue(asked({}), cfg, now), "reminder");
  assert.equal(reviewEmailDue(asked({ emailAt: ago(3) }), cfg, now), "");
  assert.equal(reviewEmailDue(asked({ reminderAt: ago(1) }), cfg, now), "");
  assert.equal(reviewEmailDue(asked({ reviewedAt: ago(2) }), cfg, now), "");
  assert.equal(reviewEmailDue(asked({ optedOutAt: ago(2) }), cfg, now), "");
  assert.equal(reviewEmailDue(asked({ whatsappAt: ago(2) }), cfg, now), "");
  assert.equal(reviewEmailDue(asked({}), { ...cfg, reminderEnabled: false }, now), "");
  // Asked by staff on WhatsApp only: no automatic email on top.
  assert.equal(reviewEmailDue(order({ reviewRequestedAt: ago(7), reviewRequest: { whatsappAt: ago(7) } }), cfg, now), "");
});

test("a failed email is retried the next day, not every 30 minutes", () => {
  const failed = (d) => order({ reviewRequest: { failCount: 1, lastTriedAt: ago(d) } });
  assert.equal(reviewEmailDue(failed(0.1), cfg, now), "");
  assert.equal(reviewEmailDue(failed(1.1), cfg, now), "first");
});

test("email: all five ratings are offered, text is escaped, and it can be stopped", () => {
  const { subject, html } = buildReviewRequestEmail({
    order: order({ customer: { name: "<b>Ali</b>" } }),
    products: [{ name: "Splitter <script>", image: "/media/a.webp" }],
    reviewUrl: "https://crazzycars.pk/review/1?t=abc",
    stopUrl: "https://crazzycars.pk/review/1/stop?t=abc",
  });
  assert.match(subject, /ORD-1/);
  for (const n of [1, 2, 3, 4, 5]) assert.ok(html.includes(`t=abc&amp;r=${n}`), `star ${n}`);
  assert.ok(!html.includes("<script>") && !html.includes("<b>Ali"));
  assert.ok(html.includes("/review/1/stop?t=abc"));
});

test("public name hides the surname; placeholder addresses are never emailed", () => {
  assert.equal(publicReviewerName("Ali Raza"), "Ali R.");
  assert.equal(publicReviewerName("Guest"), "");
  assert.equal(isSendableEmail("invoice+92300@crazzycars.pk"), false);
  assert.equal(isSendableEmail("ali@gmail.con"), false);
});

test("the sender claims an order before emailing and the cart task survives its errors", () => {
  const runner = read("storecraft-store/lib/reviewRequestRunner.js");
  assert.ok(runner.indexOf("findOneAndUpdate") < runner.indexOf("await sendEmail("));
  assert.match(read("storecraft-store/app/api/cron/abandoned-carts/route.js"), /return await runReviewRequests\(\);\s*\} catch/);
  // Opting out needs a button press: mail scanners open every link.
  assert.doesNotMatch(read("storecraft-store/app/review/[orderId]/stop/route.js").split("export async function POST")[0], /updateOne/);
});
