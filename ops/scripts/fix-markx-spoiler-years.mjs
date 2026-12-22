#!/usr/bin/env node
/**
 * Toyota Mark X ABS Roof Spoiler (CC-EXT-135, 6a62627f0786ea8adbf05b13) was named
 * "2020-2022", but the Mark X was only built 2004–2019, its photos show the first
 * generation (X120), and its own fitment list says Mark X 1 Gen (X120) 2004–2011.
 * Owner asked (21 Dec 2026) to fix the years: everything customer-facing now says 2004-2011.
 *
 * The old web address keeps working: the old slug is added to previousSlugs, which
 * resolveProductSlug() already follows.
 *
 * Usage (crazzycars-store container, production DB):
 *   node fix-markx-spoiler-years.mjs                    # dry run, writes nothing
 *   node fix-markx-spoiler-years.mjs --apply            # backup, then update
 *   node fix-markx-spoiler-years.mjs --restore=<backup.json>
 */
import fs from "fs";
import path from "path";

const LIVE_DB = "crazzycars_motorsports";
const ID = "6a62627f0786ea8adbf05b13";
const OLD_SLUG = "toyota-mark-x-abs-roof-spoiler-2020-2022";
const NEW_SLUG = "toyota-mark-x-abs-roof-spoiler-2004-2011";

export function fixYears(s) {
  if (typeof s !== "string") return s;
  return s
    .replace(/2020-2022/g, "2004-2011")
    .replace(/2020–2022/g, "2004–2011")
    .replace(/mark x 2020 spoiler/gi, "mark x 2004 spoiler")
    // Fitment section written as single years (missed by the first run, 21 Dec).
    .replace(/Toyota Mark X: 2020, 2021, 2022\.?/g, "Toyota Mark X: 2004–2011.");
}

export function planSet(p) {
  const set = {};
  const put = (k, v) => {
    if (v !== undefined && JSON.stringify(v) !== JSON.stringify(k.split(".").reduce((o, x) => o?.[x], p))) set[k] = v;
  };
  put("name", fixYears(p.name));
  put("slug", NEW_SLUG);
  put("shortDescription", fixYears(p.shortDescription));
  put("longDescription", fixYears(p.longDescription));
  put("description", fixYears(p.description));
  put("metaTitle", fixYears(p.metaTitle));
  put("metaDescription", fixYears(p.metaDescription));
  if (Array.isArray(p.tags)) put("tags", p.tags.map(fixYears));
  if (p.seo) {
    put("seo.metaTitle", fixYears(p.seo.metaTitle));
    put("seo.metaDescription", fixYears(p.seo.metaDescription));
    if (Array.isArray(p.seo.metaKeywords)) put("seo.metaKeywords", p.seo.metaKeywords.map(fixYears));
  }
  (p.media?.images || []).forEach((img, i) => {
    if (img?.altText) put(`media.images.${i}.altText`, fixYears(img.altText));
  });
  const prev = Array.isArray(p.previousSlugs) ? p.previousSlugs : [];
  if (!prev.includes(OLD_SLUG)) set.previousSlugs = [...prev, OLD_SLUG];
  return set;
}

async function main() {
  const mongoose = (await import("mongoose")).default;
  const uri = process.env.MONGODB_URI || "";
  if (!uri) throw new Error("Set MONGODB_URI");
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (db.databaseName !== LIVE_DB) throw new Error(`REFUSE connected ${db.databaseName}`);
  const Products = db.collection("products");
  const _id = new mongoose.Types.ObjectId(ID);
  try {
    const restore = (process.argv.find((a) => a.startsWith("--restore=")) || "").slice(10);
    if (restore) {
      const b = JSON.parse(fs.readFileSync(restore, "utf8"));
      const { _id: _ignored, ...doc } = b;
      const unset = Object.fromEntries(Object.keys(doc).filter((k) => doc[k] == null).map((k) => [k, ""]));
      for (const k of Object.keys(unset)) delete doc[k];
      const res = await Products.updateOne({ _id }, { $set: doc, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
      console.log(`RESTORED ${res.modifiedCount}`);
      return;
    }
    const p = await Products.findOne({ _id });
    if (!p) throw new Error("product not found");
    if (p.slug !== OLD_SLUG && p.slug !== NEW_SLUG) throw new Error(`unexpected slug ${p.slug}`);
    if (await Products.countDocuments({ slug: NEW_SLUG, _id: { $ne: _id } })) throw new Error("new slug already used");
    const set = planSet(p);
    // Show any other field that still mentions the impossible years.
    const walk = (o, at) => {
      if (typeof o === "string") { if (/\b202[0-2]\b/.test(o) && !/\/media\//.test(o)) console.log("still has 2020-22:", at, JSON.stringify(o).slice(0, 120)); return; }
      if (o && typeof o === "object" && !(o instanceof Date) && !o._bsontype) for (const [k, v] of Object.entries(o)) walk(v, at ? `${at}.${k}` : k);
    };
    walk({ ...p, ...Object.fromEntries(Object.entries(set).filter(([k]) => !k.includes("."))) }, "");
    for (const [k, v] of Object.entries(set)) console.log(k, "=>", JSON.stringify(v).slice(0, 200));
    if (!process.argv.includes("--apply")) {
      console.log("\nDRY RUN — nothing written. Re-run with --apply.");
      return;
    }
    // Back up the old value of exactly the fields being changed (dotted paths).
    const backup = Object.fromEntries(Object.keys(set).map((k) => [k, k.split(".").reduce((o, x) => o?.[x], p)]));
    const out = path.resolve(`markx-years-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    fs.writeFileSync(out, JSON.stringify({ _id: ID, ...backup }, null, 2));
    console.log(`backup: ${out}`);
    const res = await Products.updateOne({ _id }, { $set: { ...set, updatedAt: new Date() } });
    console.log(`APPLIED: ${res.modifiedCount}`);
  } finally {
    await mongoose.disconnect();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });
}
