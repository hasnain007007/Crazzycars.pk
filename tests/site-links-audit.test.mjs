import { test } from "node:test";
import assert from "node:assert/strict";
import { fixInternalHref, setLiveLinkTargets, transformContentLink } from "../storecraft-store/lib/contentLinks.mjs";
import { collapseRedirectChains } from "../storecraft-store/lib/redirectChains.mjs";
import { rewriteStorePath } from "../storecraft-store/lib/legacyHandleMaps.mjs";
import { pruneRedirectedCategories } from "../storecraft-store/lib/emptyLeafCategory.js";
import { isRedirectSourcePath } from "../storecraft-store/lib/deletedUrlRedirects.mjs";
import { OLD_BLOG_NEWS_REDIRECTS } from "../storecraft-store/lib/oldBlogNewsRedirects.mjs";

test("menu/footer links to merged categories go straight to the live category", () => {
  assert.equal(rewriteStorePath("/categories/car-organizers"), "/categories/interior");
  assert.equal(rewriteStorePath("/categories/trunk-mats"), "/categories/floor-mats");
  assert.equal(rewriteStorePath("/categories/floor-mats"), "/categories/floor-mats");
});

test("merged categories are dropped from the menu tree; their children move up", () => {
  const tree = [
    { slug: "interior", children: [{ slug: "floor-mats", children: [] }, { slug: "car-organizers", children: [{ slug: "kid", children: [] }] }] },
  ];
  const out = pruneRedirectedCategories(tree, isRedirectSourcePath);
  assert.deepEqual(out[0].children.map((c) => c.slug), ["floor-mats", "kid"]);
});

test("redirect chains collapse to one hop; patterns untouched", () => {
  const out = collapseRedirectChains([
    { source: "/perfume", destination: "/categories/perfumes", permanent: true },
    { source: "/categories/perfumes", destination: "/categories/air-freshener-decoration", permanent: true },
    { source: "/collection/:slug", destination: "/collections/:slug", permanent: true },
    { source: "/track", destination: "/track-order", permanent: false },
  ]);
  assert.equal(out[0].destination, "/categories/air-freshener-decoration");
  assert.equal(out[2].destination, "/collections/:slug");
  assert.equal(out[3].permanent, false);
});

test("old delivery-charges blog URL no longer redirects into a 404", () => {
  const r = OLD_BLOG_NEWS_REDIRECTS.find((x) => x.source === "/blogs/crazzycars-delivery-charges-regular-vs-bulky-pakistan");
  assert.equal(r.destination, "/shipping-policy");
});

test("content links: aliases fixed, dead car hubs / unpublished posts unlinked", () => {
  setLiveLinkTargets({ cars: new Set(["honda-city-2021-present"]), blogs: new Set(["car-accessories-returns-wrong-item-pakistan"]) });
  assert.equal(fixInternalHref("/categories/trunk-mats"), "/categories/floor-mats");
  assert.equal(fixInternalHref("https://crazzycars.pk/categories/car-organizers?x=1"), "/categories/interior?x=1");
  assert.equal(fixInternalHref("/cars/honda-brv-2017-present"), null);
  assert.equal(fixInternalHref("/cars/honda-city-2021-present"), "/cars/honda-city-2021-present");
  assert.equal(fixInternalHref("/cars/honda-hrv-2022-present"), null);
  assert.equal(fixInternalHref("/blogs/delivery-charges-regular-vs-bulky-pakistan"), null);
  assert.equal(fixInternalHref("https://wa.me/923284010007"), "https://wa.me/923284010007");
  assert.equal(fixInternalHref("/media/products/x.jpg"), "/media/products/x.jpg");
  assert.deepEqual(transformContentLink("a", { href: "/cars/honda-brv-2017-present" }), { tagName: "span", attribs: {} });
});

test("sanitizer keeps the words of a dead link and drops the anchor", async () => {
  const { sanitizeProductHtml } = await import("../storecraft-store/lib/sanitizeHtml.js");
  setLiveLinkTargets({ cars: new Set(["honda-city-2021-present"]) });
  const html = sanitizeProductHtml('<p><a href="/cars/honda-brv-2017-present">Honda BR-V accessories</a> · <a href="/categories/trunk-mats">Trunk mats</a></p>');
  assert.match(html, /Honda BR-V accessories/);
  assert.doesNotMatch(html, /honda-brv-2017-present/);
  assert.match(html, /href="\/categories\/floor-mats"/);
});

test("sign-in probe does not read the httpOnly session cookie from document.cookie", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../storecraft-store/lib/customerAuth.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\.test\(document\.cookie/, "no client-side session-cookie gate");
  assert.match(src, /\/api\/customer\/me\?soft=1/);
  assert.doesNotMatch(src, /console\.log\(/, "no customer data in the browser console");
  const route = readFileSync(new URL("../storecraft-store/app/api/customer/me/route.js", import.meta.url), "utf8");
  assert.match(route, /searchParams\?\.get\("soft"\) === "1"/);
  assert.match(route, /\{ status: 401 \}/, "non-soft callers still get 401");
});
