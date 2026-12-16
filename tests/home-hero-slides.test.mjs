import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HERO_SLIDES } from "../storecraft-store/lib/heroSlides.js";
import { CRITICAL_CSS } from "../storecraft-store/lib/criticalCss.js";
import { realCarCutout } from "../storecraft-store/lib/realCars.js";

const store = new URL("../storecraft-store/", import.meta.url);
const read = (p) => readFileSync(new URL(p, store), "utf8");

test("every banner slide is a brand message on a real car, with a page to open", () => {
  assert.ok(HERO_SLIDES.length >= 3 && HERO_SLIDES.length <= 6);
  const ids = new Set();
  for (const s of HERO_SLIDES) {
    assert.ok(!ids.has(s.id), `${s.id} twice`);
    ids.add(s.id);
    assert.ok(Array.isArray(s.word) && s.word.length === 2 && s.word.every((w) => w.length <= 12), s.id);
    assert.match(s.tone, /^(red|night|silver)$/);
    assert.ok(s.line.length > 20 && s.line.length < 130, s.id);
    assert.match(s.cta.href, /^\/[a-z-]*$/, s.id);
    assert.ok(s.cta.label && (!s.more || (s.more.label && /^\/[a-z-]*$/.test(s.more.href))), s.id);
    const cut = realCarCutout(s.car.slug, s.car.rear);
    assert.ok(cut && existsSync(new URL(`public${cut.src}`, store)), `${s.id}: no picture of ${s.car.slug}`);
    assert.ok(s.car.name, s.id);
  }
});

test("the banner shows no product fitted on a car, and no typed-in numbers that can go stale", () => {
  const src = read("lib/heroSlides.js");
  assert.doesNotMatch(src, /Rs\.?\s*\d|\b\d+%/);
  assert.doesNotMatch(read("components/home/BrandStage.jsx"), /pst__pin|pst__art|heroPart/);
  assert.ok(!existsSync(new URL("public/hero-parts", store)));
  // the prepaid discount in the COD slide is the live one
  assert.match(src, /\{prepaid\}/);
  assert.match(read("components/home/BrandHero.jsx"), /replace\("\{prepaid\}", String\(prepaidPercent\)\)/);
});

test("the banner's first slide is ready before the full styles arrive", () => {
  assert.match(CRITICAL_CSS, /\.pst__slide\[data-state="active"\]\{[^}]*visibility:visible/);
  assert.match(CRITICAL_CSS, /\.pst\{[^}]*height:clamp\(/);
  assert.match(read("app/page.jsx"), /rel="preload" as="image" imageSrcSet=\{heroCarSrcSet\(HERO_SLIDES\[0\]\)\}/);
});
