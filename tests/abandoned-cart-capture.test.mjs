/**
 * Abandoned cart: capture the shopper's WhatsApp number reliably + usable admin view.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as storePhone from "../storecraft-store/lib/pkPhone.js";
import * as adminPhone from "../storecraft-admin/lib/pkPhone.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Urdu / Arabic keyboard digits are saved (store + admin)", () => {
  for (const m of [storePhone, adminPhone]) {
    assert.equal(m.phoneForStorage("٠٣٢٨٤٠١٠٠٠٧").phone, "03284010007"); // Arabic-Indic
    assert.equal(m.phoneForStorage("۰۳۲۸ ۴۰۱۰۰۰۷").phone, "03284010007"); // Urdu (Extended)
    assert.equal(m.phoneForStorage("۰۳۲۸ ۴۰۱۰۰۰۷").phoneValid, true);
    assert.equal(m.normalizeWhatsAppPhone("۰۳۲۸۴۰۱۰۰۰۷").waDigits, "923284010007");
    // Normal inputs unchanged.
    assert.equal(m.phoneForStorage("0328-4010007").phone, "03284010007");
    assert.equal(m.phoneForStorage("+92 328 4010007").phone, "03284010007");
  }
});

test("checkout asks for the WhatsApp number first (before name)", () => {
  const v = read("storecraft-store/components/store/CheckoutView.jsx");
  const wa = v.indexOf("WhatsApp number <span");
  const name = v.indexOf("Name <span");
  assert.ok(wa > 0 && name > 0 && wa < name, "WhatsApp number must come before Name");
  assert.doesNotMatch(v, /autoFocus=/);
});

test("cart sync: checkout stage only moves forward (background cart sync can't hide checkout)", () => {
  const r = read("storecraft-store/app/api/cart/sync/route.js");
  assert.match(r, /if \(items\.length === 0 \|\| next >= prev\) doc\.checkoutStage = checkoutStage;/);
});

test("admin abandoned carts: settings behind a button, responsive cards, friendly stages", () => {
  const page = read("storecraft-admin/components/abandoned-carts/AbandonedCartsPage.jsx");
  assert.match(page, /const \[showSettings, setShowSettings\] = useState\(false\);/);
  assert.match(page, /\{showSettings \? \(/);
  assert.match(page, /<ul className="adm-cart-list">/);
  assert.doesNotMatch(page, /<table/);
  assert.match(page, /checkout_details: \{ label: "At checkout"/);
  assert.match(page, /No phone yet — left before entering it/);
  const modal = read("storecraft-admin/components/abandoned-carts/AbandonedCartDetailModal.jsx");
  assert.ok(modal.indexOf("Cart items (") < modal.indexOf("Session timeline"), "items before timeline");
  assert.match(modal, /Technical details \(session, recover link, device\)/);
  assert.match(read("storecraft-admin/components/layout/Sidebar.jsx"), /h-\[100dvh\]/);
});

test("follow-up queue: hot-first buckets, to-follow-up filter, sidebar badge, messaged state", () => {
  const api = read("storecraft-admin/app/api/abandoned-carts/route.js");
  // phone & not messaged → phone & messaged → no phone
  assert.match(api, /\$cond: \[\{ \$eq: \["\$_hasPhone", 1\] \}, \{ \$cond: \[\{ \$eq: \["\$_messaged", 1\] \}, 1, 0\] \}, 2\]/);
  assert.match(api, /\{ \$sort: \{ _bucket: 1, _stage: -1, lastActivityAt: -1 \} \}/);
  assert.match(api, /contact === "to_follow_up"\) andParts\.push\(phonePresent, notMessaged\)/);
  const count = read("storecraft-admin/app/api/abandoned-carts/count/route.js");
  assert.match(count, /"reminders\.channel": \{ \$ne: "whatsapp" \}/);
  assert.match(count, /hasCapability\(user, "canManageOrders"\)/);
  assert.match(read("storecraft-admin/components/layout/Sidebar.jsx"), /item\.href === "\/abandoned-carts" && cartFollowUps > 0/);
  const page = read("storecraft-admin/components/abandoned-carts/AbandonedCartsPage.jsx");
  assert.match(page, /✓ Messaged \{timeAgo\(lastWa\)\}/);
  assert.match(page, /lastWa \? "Message again" : "WhatsApp"/);
  assert.match(page, /value: "to_follow_up"/);
});

test("reviews: WhatsApp request adds the Google link; on-site thank-you offers Google to everyone", async () => {
  const { buildReviewRequestWhatsAppMessage } = await import("../storecraft-admin/lib/reviewRequestToken.js");
  const msg = buildReviewRequestWhatsAppMessage({ orderNumber: "ORD-1", customer: { name: "Ali" } }, "https://crazzycars.pk/review/x?t=y");
  assert.match(msg, /https:\/\/crazzycars\.pk\/review\/x\?t=y/);
  assert.match(msg, /A review on Google helps other car owners find us:\n🌟 https:\/\/crazzycars\.pk\/review\n/);
  assert.match(msg, /honest/);
  assert.doesNotMatch(msg, /discount|coupon|free|reward|5[- ]star|if you (loved|liked)/i);
  const form = read("storecraft-store/components/store/OrderReviewForm.jsx");
  const done = form.slice(form.indexOf("if (!product) {"), form.indexOf("return (\n    <form"));
  // Unconditional (not tied to the rating) — no review gating.
  assert.match(done, /<GoogleReviewCard variant="delivered" compact/);
  assert.doesNotMatch(done, /rating\s*[><=]/);
});

test("free WhatsApp queue: one tap opens + logs + next; paid-API button hidden unless configured", () => {
  const q = read("storecraft-admin/components/abandoned-carts/WhatsAppQueue.jsx");
  assert.match(q, /contact: "to_follow_up", sort: "priority"/);
  assert.match(q, /const ok = openWhatsApp\(wa\.waDigits \|\| wa\.normalized, message\);/);
  assert.match(q, /action: "log-whatsapp"/);
  assert.match(q, /setIdx\(\(i\) => i \+ 1\)/);
  const page = read("storecraft-admin/components/abandoned-carts/AbandonedCartsPage.jsx");
  assert.match(page, /<WhatsAppQueueButton/);
  assert.match(read("storecraft-admin/components/abandoned-carts/BulkWhatsAppButton.jsx"), /if \(!info\?\.configured\) return null;/);
});
