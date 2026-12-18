#!/usr/bin/env node
/**
 * One command for every SEO check (Phase 10). Read-only.
 *
 *   node scripts/seo/check.mjs            → unit tests for SEO code (fast, offline)
 *   node scripts/seo/check.mjs --live     → tests + full crawl of crazzycars.pk + structured-data check
 *   node scripts/seo/check.mjs --from reports/seo/<crawl>.json   → judge an existing crawl
 *
 * Exits 1 when something that would hurt Google is found:
 *   - a sitemap page that is not 200, is noindex, or has a canonical pointing elsewhere
 *   - a redirect that ends on a 404/410 or a noindex page, or takes more than one step
 *   - a JSON-LD error
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const args = process.argv.slice(2);
const live = args.includes("--live");
const fromIdx = args.indexOf("--from");
let crawlJson = fromIdx >= 0 ? args[fromIdx + 1] : null;
const problems = [];

// 1. Unit tests for SEO code.
const tests = fs
  .readdirSync(path.join(root, "tests"))
  .filter((f) => /^(seo-|site-check|robots-|business-facts)/.test(f) && /\.test\.(mjs|js|ts)$/.test(f))
  .map((f) => path.join("tests", f));
console.log(`• Running ${tests.length} SEO test files…`);
const t = spawnSync(
  process.execPath,
  ["--experimental-strip-types", "--import", "./tests/alias-loader.mjs", "--test", ...tests],
  { cwd: root, encoding: "utf8" }
);
const pass = (t.stdout.match(/^ℹ pass (\d+)/m) || [])[1];
const fail = Number((t.stdout.match(/^ℹ fail (\d+)/m) || [])[1] || 0);
console.log(`  tests: ${pass} passed, ${fail} failed`);
if (fail) problems.push(`${fail} SEO test(s) failed — run the tests to see which`);

// 2. Live crawl.
if (live && !crawlJson) {
  const tag = `seo-check`;
  console.log("• Crawling the live site (a few minutes)…");
  execFileSync(process.execPath, ["scripts/seo/crawl.mjs", "--tag", tag], { cwd: root, stdio: "inherit" });
  const files = fs.readdirSync(path.join(root, "reports/seo")).filter((f) => f.startsWith(`${tag}-`) && f.endsWith(".json")).sort();
  crawlJson = path.join("reports/seo", files[files.length - 1]);
}

if (crawlJson) {
  const rows = JSON.parse(fs.readFileSync(path.join(root, crawlJson), "utf8"));
  const sitemap = rows.filter((r) => String(r.source || "").startsWith("sitemap"));
  const norm = (u) => String(u || "").replace(/^https?:\/\/[^/]+/, "").replace(/\/+$/, "") || "/";
  const badSitemap = sitemap.filter(
    (r) => r.status !== 200 || r.hops || r.noindex || (r.canonical && norm(r.canonical) !== norm(r.url))
  );
  const redirects = rows.filter((r) => r.hops);
  const badRedirects = redirects.filter((r) => (r.status !== 200 && r.status !== 410) || r.noindex);
  // Next.js removes a trailing slash before our own redirects run; that first step is harmless.
  const slashOnly = (r) => r.hops === 2 && /\/$/.test(r.url) && String(r.chain).split(" > ")[0].endsWith(r.url.replace(/\/$/, ""));
  const chains = redirects.filter((r) => r.hops > 1 && !slashOnly(r));
  const ldErrors = rows.filter((r) => Number(r.ldErrors) > 0);
  const { isNearDuplicateHeading } = await import("../../storecraft-store/lib/seo/headings.js");
  const indexable = rows.filter((r) => r.status === 200 && !r.hops && !r.noindex && r.h1);
  // Legal pages edited in Admin → Pages are allowed to repeat their title.
  const LEGAL = new Set(["/privacy-policy", "/terms-conditions"]);
  const nearDup = indexable.filter((r) => {
    if (LEGAL.has(r.url)) return false;
    const firstH2 = String(r.h2 || "").split(" | ")[0];
    return firstH2 && isNearDuplicateHeading(r.h1, firstH2);
  });
  const blogNoFaq = indexable.filter(
    (r) => r.url.startsWith("/blogs/") && /(^| \| )(FAQs?|Frequently asked questions)( \||$)/i.test(String(r.h2 || "")) && !/FAQPage/.test(String(r.ldTypes || ""))
  );
  const cityInSitemapNoindex = rows.filter((r) => /^\/car-accessories-/.test(r.url) && String(r.source || "").startsWith("sitemap") && r.noindex);
  console.log(`• Crawl ${crawlJson}: ${rows.length} URLs, ${sitemap.length} in sitemaps`);
  const report = (label, list, fmt) => {
    console.log(`  ${list.length ? "✖" : "✓"} ${label}: ${list.length}`);
    for (const r of list.slice(0, 10)) console.log(`      ${fmt(r)}`);
    if (list.length) problems.push(`${label}: ${list.length}`);
  };
  report("Sitemap pages with problems", badSitemap, (r) => `${r.url} — ${r.status}${r.noindex ? " noindex" : ""}${r.hops ? " redirects" : ""}`);
  report("Redirects ending on an error or hidden page", badRedirects, (r) => `${r.url} — ${r.chain}`);
  report("Redirects taking more than one step", chains, (r) => `${r.url} — ${r.chain}`);
  report("Pages with structured-data errors", ldErrors, (r) => r.url);
  report("Pages whose first sub-heading repeats the main heading", nearDup, (r) => `${r.url} — ${r.h1}`);
  report("Blog posts with a visible FAQ but no FAQ schema", blogNoFaq, (r) => r.url);
  report("Hidden city pages still in the sitemap", cityInSitemapNoindex, (r) => r.url);

  console.log("• Checking structured data…");
  const v = spawnSync(process.execPath, ["scripts/seo/validate-jsonld.mjs", "--from", crawlJson, "--tag", "seo-check"], {
    cwd: root,
    encoding: "utf8",
  });
  if (v.status !== 0) problems.push("structured-data validator found errors (see reports/seo/jsonld-seo-check-*.md)");
  else console.log("  ✓ structured data: no errors");
}

console.log("");
if (problems.length) {
  console.log("SEO check FAILED:");
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
console.log("SEO check passed.");
