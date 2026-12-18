#!/usr/bin/env node
/**
 * JSON-LD validator (SEO plan Phase 2.6). Read-only, no external services.
 *
 * Fetches each page (as Googlebot, so metadata is in <head>), parses every
 * application/ld+json block and checks the fields Google's rich-result docs
 * require (ERROR) or recommend (WARN) for: Product, Offer, OfferShippingDetails,
 * AggregateRating, Review, BreadcrumbList, FAQPage, BlogPosting/Article,
 * Organization/AutoPartsStore, WebSite.
 *
 * Usage:
 *   node scripts/seo/validate-jsonld.mjs --from reports/seo/<crawl>.json [--base URL] [--limit N]
 *   node scripts/seo/validate-jsonld.mjs --urls /a,/b
 * Exit code 1 when any ERROR is found (CI).
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d;
};
const BASE = opt("base", "https://crazzycars.pk").replace(/\/+$/, "");
const LIMIT = Number(opt("limit", "0"));
const OUT = opt("out", "reports/seo");
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html) CrazzyCarsSEOAudit/1.0";

function targets() {
  const urls = opt("urls", "");
  if (urls) return urls.split(",").map((u) => u.trim()).filter(Boolean);
  const from = opt("from", "");
  if (!from) throw new Error("pass --from <crawl.json> or --urls");
  const rows = JSON.parse(fs.readFileSync(from, "utf8"));
  return rows.filter((r) => r.status === 200 && !r.hops && r.ldBlocks > 0).map((r) => r.url);
}

const types = (n) => [].concat(n?.["@type"] || []);
const has = (v) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);

function walk(node, fn, parentKey = "") {
  if (Array.isArray(node)) return node.forEach((x) => walk(x, fn, parentKey));
  if (!node || typeof node !== "object") return;
  fn(node, parentKey);
  for (const [k, v] of Object.entries(node)) walk(v, fn, k);
}

/** A bare { "@id": … } reference — not a node to validate. */
const isRef = (n) => n && typeof n === "object" && n["@id"] && Object.keys(n).filter((k) => k !== "@id" && k !== "@type").length === 0;

function checkPage(url, blocks) {
  const issues = [];
  const add = (level, type, msg) => issues.push({ url, level, type, msg });
  let fullOrgNodes = 0;

  for (const b of blocks) {
    walk(b, (n, parentKey) => {
      if (isRef(n)) return;
      const t = types(n);
      if (t.includes("Product")) {
        if (!has(n.name)) add("ERROR", "Product", "missing name");
        if (!has(n.image)) add("ERROR", "Product", "missing image");
        if (!has(n.offers) && !has(n.review) && !has(n.aggregateRating)) add("ERROR", "Product", "needs offers, review or aggregateRating");
        if (!has(n.sku) && !has(n.mpn) && !has(n.gtin13) && !has(n.gtin)) add("WARN", "Product", "no sku/mpn/gtin");
        if (!has(n.brand)) add("WARN", "Product", "missing brand");
        if (!has(n.description)) add("WARN", "Product", "missing description");
      }
      if (t.includes("Offer") && parentKey !== "itemOffered") {
        const price = n.price ?? n.priceSpecification?.price;
        if (!has(price)) add("ERROR", "Offer", "missing price");
        else if (Number(price) <= 0) add("ERROR", "Offer", `price is ${price}`);
        if (!has(n.priceCurrency) && !has(n.priceSpecification?.priceCurrency)) add("ERROR", "Offer", "missing priceCurrency");
        if (!has(n.availability)) add("WARN", "Offer", "missing availability");
        if (!has(n.priceValidUntil)) add("WARN", "Offer", "missing priceValidUntil");
        if (!has(n.validFrom)) add("WARN", "Offer", "missing validFrom");
        if (!has(n.hasMerchantReturnPolicy)) add("WARN", "Offer", "missing hasMerchantReturnPolicy");
        if (!has(n.shippingDetails)) add("WARN", "Offer", "missing shippingDetails");
        if (!has(n.itemCondition)) add("WARN", "Offer", "missing itemCondition");
      }
      if (t.includes("OfferShippingDetails")) {
        if (!has(n.shippingRate)) add("ERROR", "OfferShippingDetails", "missing shippingRate");
        if (!has(n.shippingDestination)) add("ERROR", "OfferShippingDetails", "missing shippingDestination");
        if (!has(n.deliveryTime)) add("WARN", "OfferShippingDetails", "missing deliveryTime");
        else {
          if (!has(n.deliveryTime.handlingTime)) add("WARN", "OfferShippingDetails", "missing handlingTime");
          if (!has(n.deliveryTime.transitTime)) add("WARN", "OfferShippingDetails", "missing transitTime");
        }
      }
      if (t.includes("AggregateRating")) {
        if (!has(n.ratingValue)) add("ERROR", "AggregateRating", "missing ratingValue");
        if (!(Number(n.reviewCount) > 0) && !(Number(n.ratingCount) > 0)) add("ERROR", "AggregateRating", "reviewCount/ratingCount must be > 0");
      }
      if (t.includes("Review") && parentKey !== "itemReviewed") {
        if (!has(n.author)) add("ERROR", "Review", "missing author");
        if (!has(n.reviewRating?.ratingValue)) add("WARN", "Review", "missing reviewRating");
      }
      if (t.includes("BreadcrumbList")) {
        const items = [].concat(n.itemListElement || []);
        if (!items.length) add("ERROR", "BreadcrumbList", "no itemListElement");
        items.forEach((it, i) => {
          if (!has(it.position)) add("ERROR", "BreadcrumbList", `item ${i + 1} missing position`);
          if (!has(it.name) && !has(it.item?.name)) add("ERROR", "BreadcrumbList", `item ${i + 1} missing name`);
          if (i < items.length - 1 && !has(it.item)) add("ERROR", "BreadcrumbList", `item ${i + 1} missing item URL`);
        });
      }
      if (t.includes("FAQPage")) {
        const qs = [].concat(n.mainEntity || []);
        if (!qs.length) add("ERROR", "FAQPage", "no questions");
        qs.forEach((q, i) => {
          if (!has(q.name)) add("ERROR", "FAQPage", `question ${i + 1} missing name`);
          if (!has(q.acceptedAnswer?.text)) add("ERROR", "FAQPage", `question ${i + 1} missing answer text`);
        });
      }
      if (t.includes("BlogPosting") || t.includes("Article") || t.includes("NewsArticle")) {
        if (!has(n.headline)) add("ERROR", t.join("/"), "missing headline");
        if (!has(n.image)) add("WARN", t.join("/"), "missing image");
        if (!has(n.datePublished)) add("WARN", t.join("/"), "missing datePublished");
        if (!has(n.dateModified)) add("WARN", t.join("/"), "missing dateModified");
        if (!has(n.author)) add("WARN", t.join("/"), "missing author");
        if (!has(n.publisher)) add("WARN", t.join("/"), "missing publisher");
      }
      if (t.includes("AutoPartsStore") || t.includes("Organization") || t.includes("LocalBusiness")) {
        if (parentKey === "") fullOrgNodes++;
        if (parentKey === "") {
          if (!has(n.name)) add("ERROR", "Organization", "missing name");
          if (!has(n.url)) add("WARN", "Organization", "missing url");
          if (!has(n.logo)) add("WARN", "Organization", "missing logo");
          if (t.includes("AutoPartsStore") && !has(n.address)) add("ERROR", "LocalBusiness", "missing address");
          if (has(n.aggregateRating)) add("ERROR", "Organization", "self-serving aggregateRating on the store node");
        }
      }
    });
    // A page with both Article and BlogPosting describing the same post is a duplicate.
  }
  const top = blocks.flatMap((b) => (b["@graph"] ? b["@graph"] : [b])).map((b) => types(b));
  if (top.some((t) => t.includes("Article")) && top.some((t) => t.includes("BlogPosting"))) {
    add("WARN", "BlogPosting", "both Article and BlogPosting emitted — keep one");
  }
  if (fullOrgNodes > 1) add("WARN", "Organization", `${fullOrgNodes} full store nodes on one page — emit once, reference by @id`);
  return issues;
}

async function validate(url) {
  const full = url.startsWith("http") ? url : `${BASE}${url}`;
  try {
    const res = await fetch(full, { headers: { "user-agent": UA } });
    const html = await res.text();
    const blocks = [];
    const issues = [];
    for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        blocks.push(JSON.parse(m[1]));
      } catch (e) {
        issues.push({ url, level: "ERROR", type: "JSON", msg: `parse error: ${e.message.slice(0, 80)}` });
      }
    }
    return [...issues, ...checkPage(url, blocks)];
  } catch (e) {
    return [{ url, level: "ERROR", type: "FETCH", msg: String(e.message || e) }];
  }
}

(async () => {
  let list = targets();
  if (LIMIT) list = list.slice(0, LIMIT);
  process.stderr.write(`Validating JSON-LD on ${list.length} pages …\n`);
  const all = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (i < list.length) {
        const u = list[i++];
        all.push(...(await validate(u)));
      }
    })
  );
  const key = (x) => `${x.level} ${x.type}: ${x.msg.replace(/\d+/g, "N")}`;
  const groups = new Map();
  for (const x of all) groups.set(key(x), [...(groups.get(key(x)) || []), x.url]);
  const errors = all.filter((x) => x.level === "ERROR").length;
  const lines = [
    `# JSON-LD validation — ${new Date().toISOString().slice(0, 10)}`,
    "",
    `Pages: ${list.length}. Errors: ${errors}. Warnings: ${all.length - errors}.`,
    "",
    "| Level | Issue | Pages | Examples |",
    "|---|---|---|---|",
    ...[...groups.entries()]
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([k, urls]) => {
        const uniq = [...new Set(urls)];
        const [lvl, ...rest] = k.split(" ");
        return `| ${lvl} | ${rest.join(" ")} | ${uniq.length} | ${uniq.slice(0, 3).join(", ")} |`;
      }),
  ];
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `jsonld-${opt("tag", "check")}-${new Date().toISOString().slice(0, 10)}.md`);
  fs.writeFileSync(file, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  process.stderr.write(`Wrote ${file}\n`);
  process.exit(errors ? 1 : 0);
})();
