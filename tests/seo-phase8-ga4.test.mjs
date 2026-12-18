import test from "node:test";
import assert from "node:assert/strict";

test("GA4 events fired before Analytics loads are sent once it loads", async () => {
  const sent = [];
  const timers = [];
  globalThis.window = {
    setInterval: (fn, ms) => { const id = setInterval(fn, 5); timers.push(id); return id; },
    clearInterval: (id) => clearInterval(id),
  };
  const { ga4Purchase } = await import("../storecraft-store/lib/ga4.js?case=queue");
  ga4Purchase({ transactionId: "ORD-1", value: 1000, items: [] });
  assert.equal(sent.length, 0);
  window.gtag = (...args) => sent.push(args);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1], "purchase");
  assert.equal(sent[0][2].transaction_id, "ORD-1");
  for (const id of timers) clearInterval(id);
  delete globalThis.window;
});
