/**
 * robots.txt: one `*` group + one named AI/Bing group with the SAME rules
 * (SEO plan 19 Dec 2026). No Host line. Was 20 identical groups (16.6 KB) before
 * 10 Dec 2026; the named group is a single group with several User-agent lines.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  ROBOTS_ALLOW,
  ROBOTS_NAMED_AI_AGENTS,
  buildIndexableRobots,
  buildRobotsDisallowList,
} from "../storecraft-store/lib/seo/robotsTxt.js";

test("`*` group + named AI group with identical allow/disallow, plus Sitemap", () => {
  const r = buildIndexableRobots("https://crazzycars.pk/");
  assert.equal(r.rules.length, 2);
  assert.equal(r.rules[0].userAgent, "*");
  assert.deepEqual(r.rules[0].allow, ["/", "/llms.txt", "/ai.txt", "/feed/", "/ai/catalog", "/.well-known/"]);
  assert.deepEqual(r.rules[0].disallow, buildRobotsDisallowList());
  assert.deepEqual(r.rules[1].userAgent, ROBOTS_NAMED_AI_AGENTS);
  assert.deepEqual(r.rules[1].allow, r.rules[0].allow);
  assert.deepEqual(r.rules[1].disallow, r.rules[0].disallow);
  for (const bot of ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Bingbot"]) {
    assert.ok(ROBOTS_NAMED_AI_AGENTS.includes(bot), bot);
  }
  assert.equal(r.sitemap, "https://crazzycars.pk/sitemap.xml");
  assert.equal("host" in r, false);
  assert.ok(ROBOTS_ALLOW.includes("/llms.txt"));
});

test("search result URLs are blocked; private paths still blocked", () => {
  const d = buildRobotsDisallowList();
  for (const p of ["/*?q=", "/*&q=", "/*?search=", "/*&search=", "/cart/", "/api/", "/admin/", "/checkout/"]) {
    assert.ok(d.includes(p), p);
  }
});

test("robots.js uses the builder and has no Host", () => {
  const src = readFileSync(new URL("../storecraft-store/app/robots.js", import.meta.url), "utf8");
  assert.match(src, /return buildIndexableRobots\(siteUrl\);/);
  assert.doesNotMatch(src, /\bhost,?\s*\n/);
});

test("rendered size stays small", () => {
  const r = buildIndexableRobots("https://crazzycars.pk");
  const text = r.rules
    .flatMap((g) => [
      ...[].concat(g.userAgent).map((u) => `User-Agent: ${u}`),
      ...g.allow.map((a) => `Allow: ${a}`),
      ...g.disallow.map((x) => `Disallow: ${x}`),
      "",
    ])
    .concat(`Sitemap: ${r.sitemap}`)
    .join("\n");
  assert.ok(text.length < 4500, `robots.txt ~${text.length} bytes`);
});
