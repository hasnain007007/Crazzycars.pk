/**
 * One-button WhatsApp (Cloud API): payload shape, safe params, failure handling, guards.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCartReminderPayload,
  cartItemsSummary,
  cleanTemplateParam,
  sendWhatsAppTemplate,
} from "../storecraft-admin/lib/whatsappCloud.js";

const cfg = { configured: true, token: "t", phoneNumberId: "123", template: "cart_reminder", lang: "en", version: "v23.0", base: "https://graph.example" };

test("template payload: 3 body params + URL button with the recovery token", () => {
  const p = buildCartReminderPayload(
    { toDigits: "+92 300 1234567", name: "Ali", items: [{ name: "Corolla Trims" }, { name: "Mats" }], subtotal: 6999, recoveryToken: "tok123" },
    cfg
  );
  assert.equal(p.to, "923001234567");
  assert.equal(p.template.name, "cart_reminder");
  const body = p.template.components[0].parameters.map((x) => x.text);
  assert.deepEqual(body, ["Ali", "Corolla Trims + 1 more", "6,999"]);
  const btn = p.template.components[1];
  assert.equal(btn.sub_type, "url");
  assert.equal(btn.parameters[0].text, "tok123");
});

test("params are single-line, never empty, length-capped (Meta rejects newlines)", () => {
  assert.equal(cleanTemplateParam("a\nb\tc"), "a b c");
  assert.equal(cleanTemplateParam(""), "-");
  assert.equal(cleanTemplateParam("x".repeat(100), 10).length, 10);
  assert.equal(cartItemsSummary([]), "your items");
});

test("send: not configured → no request; API error → readable error, never throws", async () => {
  assert.equal((await sendWhatsAppTemplate({}, { configured: false })).ok, false);
  const realFetch = globalThis.fetch;
  try {
    let calledUrl = "";
    globalThis.fetch = async (url) => {
      calledUrl = url;
      return new Response(JSON.stringify({ error: { message: "Template name does not exist" } }), { status: 400 });
    };
    const r = await sendWhatsAppTemplate({ a: 1 }, cfg);
    assert.equal(r.ok, false);
    assert.match(r.error, /Template name does not exist/);
    assert.equal(calledUrl, "https://graph.example/v23.0/123/messages");
    globalThis.fetch = async () => new Response(JSON.stringify({ messages: [{ id: "wamid.X" }] }), { status: 200 });
    assert.deepEqual(await sendWhatsAppTemplate({ a: 1 }, cfg), { ok: true, messageId: "wamid.X" });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("bulk route guards: confirm required, 50 per click, 14 days, one per phone, stop on first failure", () => {
  const r = readFileSync(new URL("../storecraft-admin/app/api/abandoned-carts/bulk-whatsapp/route.js", import.meta.url), "utf8");
  assert.match(r, /if \(body\?\.confirm !== true\)/);
  assert.match(r, /const BULK_LIMIT = 50;/);
  assert.match(r, /const RECENT_DAYS = 14;/);
  assert.match(r, /"reminders\.channel": \{ \$ne: "whatsapp" \}/);
  assert.match(r, /if \(!byPhone\.has\(wa\.waDigits\)\)/);
  assert.match(r, /if \(i === 0\) \{/);
  assert.match(r, /denyUnlessCapability\(user, "canManageOrders"\)/);
  assert.doesNotMatch(r, /^export const (?!dynamic|maxDuration)/m);
  // Token only from env — never hard-coded / stored in DB.
  const lib = readFileSync(new URL("../storecraft-admin/lib/whatsappCloud.js", import.meta.url), "utf8");
  assert.match(lib, /process\.env\.WHATSAPP_CLOUD_TOKEN/);
  assert.doesNotMatch(lib, /EAA[A-Za-z0-9]{20,}/);
});
