#!/usr/bin/env node
/**
 * Remove the shared lead sentence that ~398 product descriptions start with
 * (SEO audit 10 Dec 2026), e.g.:
 *
 *   "The Suzuki Swift 2022-2026 Carbon Fiber Steering Trim is sold by CrazzyCars.pk,
 *    a Gujranwala car accessories shop founded in 2023; its current price in Pakistan
 *    is on this page."
 *
 * It became the Product JSON-LD description on every one of those pages, and the
 * storefront scrub (scrubStaleProductBoilerplate) keeps only the first sentence of a
 * data-cc-aeo paragraph — i.e. exactly this sentence. After the strip, the first
 * sentence is the real product description.
 *
 * Only that sentence is removed; the rest of the text is kept. A paragraph left
 * empty is removed.
 *
 * Usage (store container, production DB):
 *   node ops/scripts/strip-product-schema-boilerplate.mjs                 # dry run, writes nothing
 *   node ops/scripts/strip-product-schema-boilerplate.mjs --apply         # backup, then update
 *   node ops/scripts/strip-product-schema-boilerplate.mjs --restore=<backup.json>
 * Options: --out=<dir> (default ./strip-boilerplate-out)
 *
 * Refuses any database other than crazzycars_motorsports.
 * Product pages pick the change up within 5 minutes (ISR revalidate = 300s).
 */
import fs from "fs";
import path from "path";

const LIVE_DB = "crazzycars_motorsports";

/** Text fields that can hold the sentence (dotted paths). */
export const FIELDS = [
  "description",
  "longDescription",
  "descriptionHtml",
  "shortDescription",
  "metaDescription",
  "seo.metaDescription",
];

const CLAUSE = String.raw`its current price in Pakistan is on this page\.`;
// One sentence: no tag, and no ". " inside it (product names may contain "1.5L").
const SENTENCE_BODY = String.raw`(?:(?![.!?]\s)[^<>])*?`;
const SOLD_BY = new RegExp(
  String.raw`The\s${SENTENCE_BODY}\sis sold by CrazzyCars\.pk${SENTENCE_BODY};?\s*${CLAUSE}[ \t]*`,
  "gi"
);
// Any other sentence that ends with the clause, starting at a tag or sentence boundary.
const ANY_SENTENCE = new RegExp(String.raw`(^|>|[.!?]\s+)(${SENTENCE_BODY}${CLAUSE})[ \t]*`, "gi");

/** True when the text contains the boilerplate clause. */
export function hasBoilerplate(text) {
  return new RegExp(CLAUSE, "i").test(String(text || ""));
}

/**
 * Remove the boilerplate sentence; keep everything else.
 * @param {string} text HTML or plain text
 * @returns {string}
 */
export function stripBoilerplate(text) {
  const src = String(text ?? "");
  if (!hasBoilerplate(src)) return src;
  let out = src.replace(SOLD_BY, "");
  out = out.replace(ANY_SENTENCE, (_m, lead) => (/^[.!?]/.test(lead) ? lead.trimEnd() + " " : lead));
  // Paragraphs left empty, and whitespace left at the start of a paragraph.
  out = out.replace(/<p([^>]*)>\s*<\/p>\s*/gi, "");
  out = out.replace(/(<p[^>]*>)\s+/gi, "$1");
  return out.replace(/^\s+/, "");
}

function getPath(obj, dotted) {
  return dotted.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/** $set for one product, or null if nothing changes. */
export function stripSet(p) {
  const set = {};
  for (const f of FIELDS) {
    const v = getPath(p, f);
    if (typeof v !== "string" || !hasBoilerplate(v)) continue;
    const next = stripBoilerplate(v);
    if (next !== v) set[f] = next;
  }
  return Object.keys(set).length ? set : null;
}

function arg(name, fallback = "") {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const hasFlag = (name) => process.argv.includes(`--${name}`);

function dbNameFromUri(uri) {
  try {
    const u = new URL(uri.replace(/^mongodb(\+srv)?:\/\//, "http://"));
    return decodeURIComponent((u.pathname || "").replace(/^\//, "").split("/")[0] || "");
  } catch {
    return "";
  }
}

async function main() {
  // Loaded here so the pure helpers above can be unit-tested without a DB driver.
  const mongoose = (await import("mongoose")).default;
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";
  if (!uri) {
    console.error("Set MONGODB_URI");
    process.exit(2);
  }
  if (dbNameFromUri(uri) && dbNameFromUri(uri) !== LIVE_DB) {
    console.error(`REFUSE DB ${dbNameFromUri(uri)} (expected ${LIVE_DB})`);
    process.exit(2);
  }
  const outDir = arg("out", path.resolve("strip-boilerplate-out"));
  const restore = arg("restore");
  const apply = hasFlag("apply");

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (db.databaseName !== LIVE_DB) {
    console.error(`REFUSE connected ${db.databaseName}`);
    process.exit(2);
  }
  const Product = db.collection("products");

  try {
    if (restore) {
      const rows = JSON.parse(fs.readFileSync(restore, "utf8"));
      let n = 0;
      for (const r of rows) {
        const res = await Product.updateOne({ _id: new mongoose.Types.ObjectId(r._id) }, { $set: r.before });
        n += res.modifiedCount;
      }
      console.log(`RESTORED ${n} of ${rows.length} products from ${restore}`);
      return;
    }

    const or = FIELDS.map((f) => ({ [f]: { $regex: "current price in Pakistan is on this page", $options: "i" } }));
    const projection = Object.fromEntries([["name", 1], ["slug", 1], ...FIELDS.map((f) => [f, 1])]);
    const candidates = await Product.find({ $or: or }).project(projection).toArray();
    const plan = candidates
      .map((p) => ({ p, set: stripSet(p) }))
      .filter((x) => x.set);

    const perField = {};
    for (const { set } of plan) for (const f of Object.keys(set)) perField[f] = (perField[f] || 0) + 1;
    console.log(`products containing the sentence: ${candidates.length}`);
    console.log(`  to update: ${plan.length}`, perField);
    for (const { p, set } of plan.slice(0, 5)) {
      const f = Object.keys(set)[0];
      const before = String(getPath(p, f)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
      const after = String(set[f]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
      console.log(`\n  /${p.slug} [${f}]\n    before: ${before}\n    after:  ${after}`);
    }

    if (!apply) {
      console.log("\nDRY RUN — nothing written. Re-run with --apply.");
      return;
    }

    fs.mkdirSync(outDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backup = path.join(outDir, `backup-${stamp}.json`);
    fs.writeFileSync(
      backup,
      JSON.stringify(
        plan.map(({ p, set }) => ({
          _id: String(p._id),
          slug: p.slug,
          before: Object.fromEntries(Object.keys(set).map((f) => [f, getPath(p, f)])),
        })),
        null,
        2
      )
    );
    console.log(`backup: ${backup}`);

    let modified = 0;
    for (const { p, set } of plan) {
      const res = await Product.updateOne({ _id: p._id }, { $set: { ...set, updatedAt: new Date() } });
      modified += res.modifiedCount;
    }
    console.log(`APPLIED: ${modified} of ${plan.length} products.`);
    console.log(`Undo: node ops/scripts/strip-product-schema-boilerplate.mjs --restore=${backup}`);
  } finally {
    await mongoose.disconnect();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
