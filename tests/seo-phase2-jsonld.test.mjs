/**
 * SEO plan Phase 2 (19 Dec 2026): one store entity, page nodes point at it,
 * blog posts emit one type, brand disambiguation.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

await import("./alias-loader.mjs");
const { organizationJsonLd, websiteJsonLd, webPageJsonLd, ORG_ALTERNATE_NAMES } = await import(
  "../storecraft-store/lib/seo/jsonld.js"
);
const { STORE_NAP } = await import("../storecraft-store/config/store-nap.js");
const src = (p) => readFileSync(new URL(`../storecraft-store/${p}`, import.meta.url), "utf8");

test("store node: one @id, description says double z + Gujranwala, GBP in sameAs, no self rating", () => {
  const org = organizationJsonLd();
  assert.match(org["@id"], /\/#org$/);
  assert.match(org.description, /double z/);
  assert.match(org.description, /Gujranwala, Pakistan/);
  for (const n of ["CrazzyCars", "Crazzy Cars", "CrazzyCars.pk", "Crazy Cars PK"]) assert.ok(org.alternateName.includes(n), n);
  assert.ok(org.sameAs.includes(STORE_NAP.mapUrl), "GBP link in sameAs");
  assert.deepEqual(org.areaServed, { "@type": "Country", name: "Pakistan" });
  assert.ok(Array.isArray(org.knowsAbout) && org.knowsAbout.length >= 3);
  assert.equal("aggregateRating" in org, false);
  // Settings may add names but never drop the defaults or duplicate them.
  const o2 = organizationJsonLd({ alternateName: ["crazzycars", "Extra Name"] });
  assert.equal(o2.alternateName.filter((n) => n.toLowerCase() === "crazzycars").length, 1);
  assert.ok(o2.alternateName.includes("Extra Name"));
  assert.deepEqual(ORG_ALTERNATE_NAMES.every((n) => o2.alternateName.includes(n)), true);
});

test("WebSite node references the store as publisher", () => {
  const w = websiteJsonLd();
  assert.match(w["@id"], /\/#website$/);
  assert.match(w.publisher["@id"], /\/#org$/);
});

test("info page node points at #org and #website", () => {
  const p = webPageJsonLd({ type: "ContactPage", path: "/contact", name: "Contact", description: "Phone" });
  assert.equal(p["@type"], "ContactPage");
  assert.match(p["@id"], /\/contact#webpage$/);
  assert.match(p.about["@id"], /\/#org$/);
  assert.match(p.isPartOf["@id"], /\/#website$/);
});

test("blog posts emit BlogPosting only (+ breadcrumb); city/contact pages no second store node", () => {
  for (const f of ["app/blogs/[slug]/page.jsx", "app/posts/[slug]/page.jsx"]) {
    assert.doesNotMatch(src(f), /\["Article", "BlogPosting"\]/, f);
  }
  assert.match(src("app/blogs/[slug]/page.jsx"), /breadcrumbJsonLd\(\[/);
  assert.doesNotMatch(src("app/city/[city]/page.jsx"), /organizationJsonLd\(/);
  assert.doesNotMatch(src("app/contact/page.jsx"), /safeJsonLd\(orgLd\)/);
});
