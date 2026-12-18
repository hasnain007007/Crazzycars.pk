import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { indexNowPaths, pingIndexNow, INDEXNOW_KEY } from "../storecraft-store/lib/seo/indexNow.js";

test("IndexNow key file is served from public/", () => {
  const f = new URL(`../storecraft-store/public/${INDEXNOW_KEY}.txt`, import.meta.url);
  assert.equal(fs.readFileSync(f, "utf8").trim(), INDEXNOW_KEY);
});

test("IndexNow only sends public page paths", () => {
  assert.deepEqual(indexNowPaths(["/", "/api/settings"]), []);
  assert.deepEqual(
    indexNowPaths(["/", "/shop", "/api/x", "/account", "/categories/exterior", "/x?y=1", "/cars/[slug]"]),
    ["/", "/shop", "/categories/exterior"]
  );
});

test("IndexNow does not ping from preview or local sites", async () => {
  let called = false;
  const r = await pingIndexNow(["/shop"], { siteUrl: "http://localhost:3000", fetchImpl: async () => { called = true; } });
  assert.equal(r.skipped, "not-live");
  assert.equal(called, false);
});

test("IndexNow posts the right body for the live site", async () => {
  let sent;
  const r = await pingIndexNow(["/shop", "/api/settings"], {
    siteUrl: "https://crazzycars.pk",
    fetchImpl: async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return { ok: true, status: 200 }; },
  });
  assert.equal(r.ok, true);
  assert.equal(sent.body.key, INDEXNOW_KEY);
  assert.deepEqual(sent.body.urlList, ["https://crazzycars.pk/shop"]);
});

test("llms.txt has an identity section and homepage links it", () => {
  const llms = fs.readFileSync(new URL("../storecraft-store/app/llms.txt/route.js", import.meta.url), "utf8");
  assert.match(llms, /## Identity/);
  assert.match(llms, /double "z"/);
  const home = fs.readFileSync(new URL("../storecraft-store/app/page.jsx", import.meta.url), "utf8");
  assert.match(home, /"text\/markdown": "\/llms\.txt"/);
});
