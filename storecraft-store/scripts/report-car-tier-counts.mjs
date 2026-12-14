#!/usr/bin/env node
/**
 * Task 1 report: count live sitemap URLs per style family × tier.
 * Usage: node scripts/report-car-tier-counts.mjs
 * Optional: --sitemap=https://crazzycars.pk/sitemap-products.xml
 */
import { STYLE_FAMILY_DEFS, CAR_TIER_MATCHES } from "../config/carTiers.js";
import { policyForProduct } from "../lib/seo/carTierPolicy.js";
import { styleKeyFromSlug } from "../lib/styleFamily.mjs";

const sitemapUrl =
  process.argv.find((a) => a.startsWith("--sitemap="))?.slice(10) ||
  "https://crazzycars.pk/sitemap-products.xml";

const res = await fetch(sitemapUrl, { headers: { "User-Agent": "CrazzyCars-tier-report/1.0" } });
if (!res.ok) throw new Error(`sitemap ${res.status}`);
const xml = await res.text();
const urls = [...xml.matchAll(/<loc>https?:\/\/[^/]+\/([^<]+)<\/loc>/g)].map((m) => m[1]);

const styleKeyToFamilyId = new Map();
for (const fam of Object.values(STYLE_FAMILY_DEFS)) {
  for (const key of fam.styleKeys) styleKeyToFamilyId.set(key, fam.id);
}
const trackedKeys = [...styleKeyToFamilyId.keys()].sort((a, b) => b.length - a.length);

/** Prefer styleKeyFromSlug; fall back to longest known style-key suffix (yearless hubs). */
function resolveStyleKey(slug) {
  const fromParser = styleKeyFromSlug(slug);
  if (fromParser && styleKeyToFamilyId.has(fromParser)) return fromParser;
  const s = String(slug || "").toLowerCase();
  for (const key of trackedKeys) {
    if (s === key || s.endsWith(`-${key}`)) return key;
  }
  return null;
}

/** @type {Record<string, Record<string, string[]>>} */
const bucket = {};
const otherStyleTier = { 1: [], 2: [], 3: [] };
const unlisted = [];

for (const slug of urls) {
  const key = resolveStyleKey(slug);
  if (!key) continue;
  const pol = policyForProduct(slug);
  // If styleKeyFromSlug failed, still attach family via suffix key.
  const famId = pol.family?.id || styleKeyToFamilyId.get(key) || "unknown";
  const tier = pol.tier == null ? "?" : String(pol.tier);
  bucket[famId] ||= {};
  bucket[famId][tier] ||= [];
  bucket[famId][tier].push(slug);

  if (pol.unlistedDefault) unlisted.push(slug);

  if ((pol.apply === "safe" || famId !== "batman") && pol.tier === 1 && famId !== "batman") {
    otherStyleTier[1].push(slug);
  }
}

console.log("=== Style × tier counts (sitemap) ===\n");
console.log("| Style family | T1 | T2 | T3 | Total |");
console.log("|---|---:|---:|---:|---:|");
for (const [id, fam] of Object.entries(STYLE_FAMILY_DEFS)) {
  const b = bucket[id] || {};
  const t1 = (b["1"] || []).length;
  const t2 = (b["2"] || []).length;
  const t3 = (b["3"] || []).length;
  console.log(`| ${fam.label} (\`${id}\`) | ${t1} | ${t2} | ${t3} | ${t1 + t2 + t3} |`);
}

console.log("\n=== Owner label → primaryCarSlug matches ===\n");
for (const row of CAR_TIER_MATCHES) {
  console.log(`T${row.tier}  ${row.primaryCarSlug}  ←  ${row.label}${row.notes ? `  (${row.notes})` : ""}`);
}

console.log("\n=== Tier 1 pages in OTHER (non-Batman) styles — leave as-is for now ===\n");
for (const slug of otherStyleTier[1].sort()) {
  console.log(`  /${slug}`);
}
console.log(`\nTotal tier-1 other-style pages: ${otherStyleTier[1].length}`);

if (unlisted.length) {
  console.log("\n=== Unlisted generations defaulted to tier 2 ===\n");
  for (const slug of unlisted.sort()) console.log(`  /${slug}`);
} else {
  console.log("\nUnlisted Batman/R3 generations defaulted to tier 2: none in sitemap.");
}
