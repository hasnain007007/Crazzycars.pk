/**
 * robots.txt: one `*` group, no Host line (SEO audit 10 Dec 2026 — was 20 identical
 * groups, 16.6 KB). Named bots follow `*`, so access is unchanged.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  ROBOTS_ALLOW,
  buildIndexableRobots,
  buildRobotsDisallowList,
} from "../storecraft-store/lib/seo/robotsTxt.js";

test("one `*` group with the same allow/disallow rules as before, plus Sitemap", () => {
  const r = buildIndexableRobots("https://crazzycars.pk/");
  assert.equal(r.rules.length, 1);
  assert.equal(r.rules[0].userAgent, "*");
  assert.deepEqual(r.rules[0].allow, ["/", "/llms.txt", "/ai.txt", "/feed/", "/ai/catalog", "/.well-known/"]);
  assert.deepEqual(r.rules[0].disallow, buildRobotsDisallowList());
  assert.equal(r.sitemap, "https://crazzycars.pk/sitemap.xml");
  assert.equal("host" in r, false);
  assert.ok(ROBOTS_ALLOW.includes("/llms.txt"));
});

test("robots.js uses the builder and no longer lists 19 identical named bots or Host", () => {
  const src = readFileSync(new URL("../storecraft-store/app/robots.js", import.meta.url), "utf8");
  assert.match(src, /return buildIndexableRobots\(siteUrl\);/);
  assert.doesNotMatch(src, /GPTBot|AI_CRAWLERS/);
  assert.doesNotMatch(src, /\bhost,?\s*\n/);
});

test("rendered size is small (one group)", () => {
  const r = buildIndexableRobots("https://crazzycars.pk");
  const g = r.rules[0];
  const text = [
    `User-Agent: ${g.userAgent}`,
    ...g.allow.map((a) => `Allow: ${a}`),
    ...g.disallow.map((d) => `Disallow: ${d}`),
    "",
    `Sitemap: ${r.sitemap}`,
  ].join("\n");
  assert.ok(text.length < 2000, `robots.txt ~${text.length} bytes`);
});
