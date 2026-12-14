#!/usr/bin/env node
/**
 * Task 2: export every tier-3 per-car URL (Batman + other R3 styles) to CSV
 * for Search Console click review BEFORE enabling TIER3_REDIRECTS_ENABLED.
 *
 * Usage: node scripts/export-tier3-urls.mjs
 * Writes: ../seo-reports/tier3-urls-YYYY-MM-DD.csv
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { STYLE_FAMILY_DEFS } from "../config/carTiers.js";
import { policyForProduct, resolveStyleKey } from "../lib/seo/carTierPolicy.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sitemapUrl =
  process.argv.find((a) => a.startsWith("--sitemap="))?.slice(10) ||
  "https://crazzycars.pk/sitemap-products.xml";

const res = await fetch(sitemapUrl, { headers: { "User-Agent": "CrazzyCars-tier3-export/1.0" } });
if (!res.ok) throw new Error(`sitemap ${res.status}`);
const xml = await res.text();
const urls = [...xml.matchAll(/<loc>(https?:\/\/[^<]+)<\/loc>/g)].map((m) => m[1]);

const tracked = new Set(Object.values(STYLE_FAMILY_DEFS).flatMap((f) => f.styleKeys));
const rows = [];

for (const loc of urls) {
  const slug = loc.replace(/^https?:\/\/[^/]+\//, "").replace(/\/+$/, "");
  const key = resolveStyleKey(slug);
  if (!key || !tracked.has(key)) continue;
  const pol = policyForProduct(slug);
  if (pol.tier !== 3) continue;
  rows.push({
    url: loc,
    slug,
    tier: pol.tier,
    styleFamily: pol.family?.id || "",
    styleKey: key,
    primaryCarSlug: pol.primaryCarSlug || "",
    redirectTarget: pol.parentSlug ? `https://crazzycars.pk/${pol.parentSlug}` : "",
    apply: pol.apply,
    keep: "", // owner fills: yes = remove from tier 3 / do not redirect
  });
}

rows.sort((a, b) => a.slug.localeCompare(b.slug));

function csvEscape(v) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const header = [
  "url",
  "slug",
  "tier",
  "styleFamily",
  "styleKey",
  "primaryCarSlug",
  "redirectTarget",
  "apply",
  "keep",
];
const lines = [header.join(",")].concat(
  rows.map((r) => header.map((h) => csvEscape(r[h])).join(","))
);

const stamp = new Date().toISOString().slice(0, 10);
const outDir = path.resolve(__dirname, "../../seo-reports");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, `tier3-urls-${stamp}.csv`);
fs.writeFileSync(outPath, lines.join("\n") + "\n", "utf8");
console.log(`Wrote ${rows.length} tier-3 URLs → ${outPath}`);
console.log(`TIER3_REDIRECTS_ENABLED is still false — enable after GSC review.`);
