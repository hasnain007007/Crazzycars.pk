import test from "node:test";
import assert from "node:assert/strict";
import { QUICK_WIN_SEO, pickFitting, applyQuickWin } from "../storecraft-store/lib/seo/quickWinSeo.js";

test("every quick-win title fits 60 and description fits 155 at realistic prices", () => {
  for (const [path, cfg] of Object.entries(QUICK_WIN_SEO)) {
    for (const price of ["Rs 499", "Rs 12,499", "Rs 144,999"]) {
      const t = pickFitting(cfg.title(price), 60);
      const d = pickFitting(cfg.description(price), 155);
      assert.ok(t, `${path} title too long at ${price}`);
      assert.ok(d, `${path} description too long at ${price}`);
      assert.ok(t.includes(price) && d.includes(price), `${path} must lead with the price`);
    }
  }
});

test("all 11 queries are covered", () => {
  const queries = Object.values(QUICK_WIN_SEO).flatMap((c) => c.query.split(" · "));
  for (const q of ["civic x interior", "honda civic x interior", "side skirts", "honda city body kit price in pakistan", "quarter glass", "led indicator", "corolla x bumper price in pakistan", "grande steering wheel", "grande paddle shifter", "ambient light for car price in pakistan", "car interior lights"]) {
    assert.ok(queries.includes(q), q);
  }
});

test("quick-win title replaces the built title", () => {
  const out = applyQuickWin({ title: "Old", description: "old", openGraph: { title: "Old" } }, { title: "New", description: "new" });
  assert.deepEqual(out.title, { absolute: "New" });
  assert.equal(out.openGraph.title, "New");
});

test("quick-win text never calls carbon-look parts carbon fibre", () => {
  // The trim page's own FAQ says "Is it real carbon fiber? No."; the paddle shifters are coated ABS.
  for (const [path, entry] of Object.entries(QUICK_WIN_SEO)) {
    for (const line of [...entry.title("Rs 1,000"), ...entry.description("Rs 1,000")]) {
      assert.doesNotMatch(line, /carbon(?![- ]look)/i, path);
    }
  }
});
