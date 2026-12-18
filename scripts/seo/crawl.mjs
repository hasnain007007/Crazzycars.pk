#!/usr/bin/env node
/**
 * CrazzyCars SEO crawler (read-only, no external services).
 *
 * Reads every URL in /sitemap.xml (+ child sitemaps, except the image sitemap)
 * and every URL in scripts/seo/appendix-urls.txt, follows redirects hop by hop,
 * and records status, chain, title, description, canonical, robots, H1/H2,
 * word count, images/alt, JSON-LD types + parse errors, hreflang and HTML size.
 *
 * Usage:
 *   node scripts/seo/crawl.mjs [--base https://crazzycars.pk] [--out reports/seo] [--tag baseline]
 *                              [--concurrency 6] [--limit N] [--no-sitemap] [--no-appendix]
 *   node scripts/seo/crawl.mjs --no-sitemap --list my-urls.txt --tag check   (any URL list, one path per line)
 *   node scripts/seo/crawl.mjs --from-json reports/seo/baseline-2026-12-18.json   (re-summarise only)
 *
 * Writes <out>/<tag>-<YYYY-MM-DD>.csv and .md (and .json for the check scripts).
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : dflt;
};
const flag = (name) => args.includes(`--${name}`);

const BASE = opt("base", "https://crazzycars.pk").replace(/\/+$/, "");
const OUT = opt("out", "reports/seo");
const TAG = opt("tag", "baseline");
const CONCURRENCY = Number(opt("concurrency", "6"));
const LIMIT = Number(opt("limit", "0"));
const UA = "CrazzyCarsSEOAudit/1.0 (+site owner audit)";
const MAX_HOPS = 6;

const here = path.dirname(new URL(import.meta.url).pathname);

async function fetchText(url) {
  const r = await fetch(url, { headers: { "user-agent": UA } });
  return r.ok ? r.text() : "";
}

async function sitemapUrls() {
  const index = await fetchText(`${BASE}/sitemap.xml`);
  const children = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const out = new Map();
  for (const child of children) {
    if (/sitemap-images/.test(child)) continue;
    const xml = await fetchText(child);
    const name = child.split("/").pop();
    for (const m of xml.matchAll(/<url>[\s\S]*?<loc>([^<]+)<\/loc>/g)) {
      const u = m[1].trim().replace(/&amp;/g, "&");
      if (!out.has(u)) out.set(u, name);
    }
  }
  return out;
}

function appendixUrls() {
  const file = opt("list", "") || path.join(here, "appendix-urls.txt");
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim().replace(/,$/, ""))
    .filter((l) => l.startsWith("/"));
}

const decode = (s) =>
  String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const strip = (s) => decode(String(s || "").replace(/<[^>]+>/g, " "));

function metaContent(html, attr, value) {
  const re = new RegExp(`<meta[^>]*${attr}=["']${value}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  return tag ? decode(tag.match(/content=["']([^"']*)["']/i)?.[1] ?? "") : null;
}

function parsePage(html) {
  // Next 16 streams metadata (title/meta/canonical) into <body> for non-bot UAs,
  // so read metadata from the whole document, and body content after </head>.
  const head = html;
  const title = decode(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = metaContent(head, "name", "description");
  const robots = metaContent(head, "name", "robots");
  const canonTag = head.match(/<link[^>]*rel=["']canonical["'][^>]*>/i)?.[0];
  const canonical = canonTag ? decode(canonTag.match(/href=["']([^"']*)["']/i)?.[1] ?? "") : null;
  const hreflang = [...head.matchAll(/<link[^>]*hreflang=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);

  const body = html.split(/<\/head>/i)[1] ?? html;
  const noScript = body.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const h1 = [...noScript.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => strip(m[1]));
  const h2 = [...noScript.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => strip(m[1]));
  const main = noScript.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? noScript;
  const words = strip(main).split(" ").filter(Boolean).length;
  const imgs = [...noScript.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const missingAlt = imgs.filter((t) => !/\balt=["'][^"']+["']/i.test(t)).length;

  const ldTypes = new Set();
  let ldBlocks = 0;
  let ldErrors = 0;
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    ldBlocks++;
    try {
      const data = JSON.parse(m[1]);
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (n && typeof n === "object") {
          if (n["@type"]) [].concat(n["@type"]).forEach((t) => ldTypes.add(t));
          Object.values(n).forEach(walk);
        }
      };
      walk(data);
    } catch {
      ldErrors++;
    }
  }
  const bad = [];
  if (/\[object Object\]/.test(html)) bad.push("[object Object]");
  if (/href=["'][^"']*\{search_term_string\}/.test(html)) bad.push("{search_term_string} href");
  if (/>\s*Rs\.?\s*0\s*</.test(noScript)) bad.push("Rs 0");
  if (/>\s*(undefined|NaN)\s*</.test(noScript)) bad.push("undefined/NaN");

  return {
    title,
    titleLen: title.length,
    description,
    descLen: description ? description.length : 0,
    canonical,
    robots,
    hreflang: hreflang.join(" "),
    h1Count: h1.length,
    h1: h1.join(" | "),
    h2: h2.slice(0, 12).join(" | "),
    words,
    images: imgs.length,
    missingAlt,
    ldBlocks,
    ldErrors,
    ldTypes: [...ldTypes].sort().join(" "),
    bad: bad.join(" "),
  };
}

async function crawlOne(pathOrUrl, source) {
  const start = pathOrUrl.startsWith("http") ? pathOrUrl : `${BASE}${pathOrUrl}`;
  const chain = [];
  let url = start;
  let res;
  let loop = false;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    try {
      res = await fetch(url, { redirect: "manual", headers: { "user-agent": UA } });
    } catch (e) {
      return { url: start, source, status: "ERR", error: String(e.message || e), chain: chain.join(" > ") };
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      const next = new URL(res.headers.get("location"), url).toString();
      chain.push(`${res.status} ${next.replace(BASE, "")}`);
      if (next === url || chain.filter((c) => c.endsWith(` ${next.replace(BASE, "")}`)).length > 1) {
        loop = true;
        break;
      }
      url = next;
      continue;
    }
    break;
  }
  const row = {
    url: start.replace(BASE, "") || "/",
    source,
    status: res.status,
    hops: chain.length,
    loop,
    chain: chain.join(" > "),
    finalUrl: url.replace(BASE, "") || "/",
    xRobots: res.headers.get("x-robots-tag") || "",
  };
  const type = res.headers.get("content-type") || "";
  if (res.status === 200 && type.includes("text/html")) {
    const html = await res.text();
    row.bytes = Buffer.byteLength(html);
    Object.assign(row, parsePage(html));
  } else {
    row.bytes = 0;
    await res.arrayBuffer().catch(() => {});
  }
  row.noindex = /noindex/i.test(`${row.robots || ""} ${row.xRobots}`);
  return row;
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
        if (++done % 100 === 0) process.stderr.write(`  ${done}/${items.length}\n`);
      }
    })
  );
  return out;
}

const COLS = [
  "url", "source", "status", "hops", "loop", "chain", "finalUrl", "noindex", "robots", "xRobots",
  "canonical", "title", "titleLen", "description", "descLen", "h1Count", "h1", "h2", "words",
  "images", "missingAlt", "ldBlocks", "ldErrors", "ldTypes", "hreflang", "bytes", "bad", "error",
];
const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function summarize(rows, date) {
  const L = [];
  const by = (k) => rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {});
  const sm = rows.filter((r) => r.source !== "appendix");
  const ap = rows.filter((r) => r.source === "appendix");
  const okHtml = rows.filter((r) => r.status === 200 && r.title !== undefined && !r.hops);
  const indexable = okHtml.filter((r) => !r.noindex);

  const dup = (key) => {
    const m = new Map();
    for (const r of indexable) {
      const v = (r[key] || "").trim();
      if (!v) continue;
      m.set(v, [...(m.get(v) || []), r.url]);
    }
    return [...m.entries()].filter(([, u]) => u.length > 1);
  };
  const finalOf = new Map(rows.map((r) => [r.url, r]));
  const list = (arr, fmt, max = 40) =>
    arr.length ? arr.slice(0, max).map((r) => `- ${fmt(r)}`).join("\n") + (arr.length > max ? `\n- … ${arr.length - max} more (see CSV)` : "") : "- none";

  L.push(`# SEO crawl — ${TAG} — ${date}`, "", `Base: ${BASE}. URLs crawled: ${rows.length} (sitemap ${sm.length}, appendix ${ap.length}).`, "");
  L.push("## Status codes (first response)", "", "| Status | All | Sitemap | Appendix |", "|---|---|---|---|");
  const firstStatus = (r) => (r.hops ? r.chain.split(" ")[0] : String(r.status));
  const fs1 = rows.reduce((m, r) => ((m[firstStatus(r)] = m[firstStatus(r)] || [0, 0, 0]), m[firstStatus(r)][0]++, m[firstStatus(r)][r.source === "appendix" ? 2 : 1]++, m), {});
  for (const [k, v] of Object.entries(fs1).sort()) L.push(`| ${k} | ${v[0]} | ${v[1]} | ${v[2]} |`);
  L.push("", "## Final status after redirects", "", ...Object.entries(by("status")).map(([k, v]) => `- ${k}: ${v}`));

  const canon = (r) => (r.canonical ? r.canonical.replace(BASE, "") || "/" : "");
  const smBad = sm.filter((r) => r.status !== 200 || r.hops || r.noindex || (r.canonical && canon(r) !== r.url));
  L.push("", `## Sitemap URLs that are not 200 + indexable + self-canonical (${smBad.length})`, "", list(smBad, (r) => `${r.url} — ${r.hops ? r.chain : r.status}${r.noindex ? " — noindex" : ""}${r.canonical && canon(r) !== r.url ? ` — canonical ${canon(r)}` : ""}`));

  const chains = rows.filter((r) => r.hops > 1);
  L.push("", `## Redirect chains (>1 hop) (${chains.length})`, "", list(chains, (r) => `${r.url} — ${r.chain}`));
  const loops = rows.filter((r) => r.loop);
  L.push("", `## Redirect loops (${loops.length})`, "", list(loops, (r) => `${r.url} — ${r.chain}`));
  const toBad = rows.filter((r) => r.hops && (r.status !== 200 || r.noindex));
  L.push("", `## Redirects ending in non-200 or noindex (${toBad.length})`, "", list(toBad, (r) => `${r.url} — ${r.chain} — final ${r.status}${r.noindex ? " noindex" : ""}`));

  const ap404 = ap.filter((r) => r.status === 404);
  L.push("", `## Appendix URLs still ending in 404 (${ap404.length})`, "", list(ap404, (r) => `${r.url}${r.hops ? ` — ${r.chain}` : ""}`, 200));
  const ap410 = ap.filter((r) => r.status === 410);
  L.push("", `## Appendix URLs returning 410 (${ap410.length})`, "", list(ap410, (r) => r.url, 80));

  const noH1 = indexable.filter((r) => r.h1Count === 0);
  const multiH1 = indexable.filter((r) => r.h1Count > 1);
  L.push("", `## Indexable pages with no H1 (${noH1.length})`, "", list(noH1, (r) => r.url));
  L.push("", `## Indexable pages with more than one H1 (${multiH1.length})`, "", list(multiH1, (r) => `${r.url} — ${r.h1}`));

  const dt = dup("title");
  const dd = dup("description");
  L.push("", `## Duplicate titles among indexable pages (${dt.length} groups)`, "", dt.length ? dt.slice(0, 30).map(([t, u]) => `- "${t}" — ${u.join(", ")}`).join("\n") : "- none");
  L.push("", `## Duplicate descriptions among indexable pages (${dd.length} groups)`, "", dd.length ? dd.slice(0, 30).map(([t, u]) => `- "${t.slice(0, 90)}…" — ${u.slice(0, 6).join(", ")}${u.length > 6 ? ` +${u.length - 6}` : ""}`).join("\n") : "- none");

  const longT = indexable.filter((r) => r.titleLen > 60 || r.titleLen < 30);
  const longD = indexable.filter((r) => !r.descLen || r.descLen > 160 || r.descLen < 70);
  L.push("", `## Titles outside 30–60 chars (${longT.length})`, "", list(longT, (r) => `${r.titleLen} — ${r.url} — ${r.title}`, 25));
  L.push("", `## Descriptions missing or outside 70–160 chars (${longD.length})`, "", list(longD, (r) => `${r.descLen} — ${r.url}`, 25));

  const ldErr = okHtml.filter((r) => r.ldErrors > 0);
  L.push("", `## JSON-LD parse errors (${ldErr.length})`, "", list(ldErr, (r) => `${r.url} — ${r.ldErrors} bad block(s)`));
  const badText = okHtml.filter((r) => r.bad);
  L.push("", `## Pages showing [object Object] / undefined / NaN / Rs 0 / {search_term_string} (${badText.length})`, "", list(badText, (r) => `${r.url} — ${r.bad}`));
  const alt = okHtml.filter((r) => r.missingAlt > 0);
  L.push("", `## Pages with images missing alt (${alt.length})`, "", list(alt, (r) => `${r.url} — ${r.missingAlt}/${r.images}`, 20));

  const heavy = [...okHtml].sort((a, b) => b.bytes - a.bytes).slice(0, 15);
  L.push("", "## Heaviest HTML", "", list(heavy, (r) => `${Math.round(r.bytes / 1024)} KB — ${r.url}`));
  const thin = indexable.filter((r) => r.words < 200);
  L.push("", `## Indexable pages under 200 words in <main> (${thin.length})`, "", list(thin, (r) => `${r.words} — ${r.url}`, 25));
  void finalOf;
  return L.join("\n") + "\n";
}

(async () => {
  const date = new Date().toISOString().slice(0, 10);
  const fromJson = opt("from-json", "");
  if (fromJson) {
    const rows = JSON.parse(fs.readFileSync(fromJson, "utf8"));
    fs.writeFileSync(fromJson.replace(/\.json$/, ".md"), summarize(rows, fromJson.match(/(\d{4}-\d{2}-\d{2})/)?.[1] || date));
    return;
  }
  const targets = new Map();
  if (!flag("no-sitemap")) {
    const sm = await sitemapUrls();
    for (const [u, src] of sm) targets.set(u.replace(BASE, "") || "/", src);
  }
  if (!flag("no-appendix")) for (const p of appendixUrls()) if (!targets.has(p)) targets.set(p, "appendix");
  let items = [...targets.entries()];
  if (LIMIT) items = items.slice(0, LIMIT);
  process.stderr.write(`Crawling ${items.length} URLs from ${BASE} …\n`);
  const rows = await pool(items, CONCURRENCY, ([u, src]) => crawlOne(u, src));

  fs.mkdirSync(OUT, { recursive: true });
  const stem = path.join(OUT, `${TAG}-${date}`);
  fs.writeFileSync(`${stem}.csv`, [COLS.join(","), ...rows.map((r) => COLS.map((c) => csvCell(r[c])).join(","))].join("\n") + "\n");
  fs.writeFileSync(`${stem}.json`, JSON.stringify(rows));
  fs.writeFileSync(`${stem}.md`, summarize(rows, date));
  process.stderr.write(`Wrote ${stem}.csv / .md / .json\n`);
})();
