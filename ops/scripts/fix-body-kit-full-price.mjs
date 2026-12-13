#!/usr/bin/env node
/**
 * Clear sale markdowns on true body-kit products (name/slug match).
 * Sets COD flags false. Does NOT invent new regular prices.
 *
 *   node ops/scripts/fix-body-kit-full-price.mjs           # dry-run
 *   node ops/scripts/fix-body-kit-full-price.mjs --apply
 */
import fs from "fs";
import path from "path";
import mongoose from "mongoose";

const LIVE_DB = "crazzycars_motorsports";
const BODY_KIT_RE = /body[-_\s]?kits?\b/i;
const UNDERBODY_RE = /under[\s-]?body/i;

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}
function dbNameFromUri(uri) {
  const m = String(uri || "").match(/\/([^/?]+)(\?|$)/);
  return m ? decodeURIComponent(m[1]) : "";
}

async function main() {
  const dryRun = !hasFlag("apply");
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";
  if (!uri) {
    console.error("Set MONGODB_URI");
    process.exit(2);
  }
  if (dbNameFromUri(uri) && dbNameFromUri(uri) !== LIVE_DB) {
    console.error(`REFUSE DB ${dbNameFromUri(uri)}`);
    process.exit(2);
  }

  await mongoose.connect(uri);
  if (mongoose.connection.db.databaseName !== LIVE_DB) {
    console.error(`REFUSE connected ${mongoose.connection.db.databaseName}`);
    process.exit(2);
  }
  const Product = mongoose.connection.db.collection("products");

  const all = await Product.find({
    $or: [{ name: BODY_KIT_RE }, { slug: BODY_KIT_RE }],
  }).toArray();

  const targets = all.filter((p) => {
    const text = `${p.name || ""} ${p.slug || ""}`;
    if (UNDERBODY_RE.test(text)) return false;
    return BODY_KIT_RE.test(text);
  });

  const plan = [];
  for (const p of targets) {
    const reg = Number(p.pricing?.regularPrice) || 0;
    const sale = Number(p.pricing?.salePrice);
    const saleActive = Number.isFinite(sale) && sale > 0 && reg > 0 && sale < reg;
    const needsCod =
      p.codEligible !== false || p.codEnabled !== false;
    if (!saleActive && !needsCod) continue;
    plan.push({
      _id: String(p._id),
      slug: p.slug,
      name: p.name,
      regular: reg,
      sale: saleActive ? sale : null,
      clearSale: saleActive,
      forceCodOff: needsCod,
    });
  }

  const outDir = path.join(process.cwd(), "ops/handoffs/body-kit-full-price");
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(outDir, `backup-${stamp}.json`);
  fs.writeFileSync(
    backupPath,
    JSON.stringify(
      {
        at: new Date().toISOString(),
        dry_run: dryRun,
        count: plan.length,
        products: targets.filter((p) => plan.some((x) => x._id === String(p._id))),
      },
      null,
      2
    )
  );

  console.log(`${dryRun ? "DRY-RUN" : "APPLY"} body kits to fix: ${plan.length}`);
  console.log(`backup ${backupPath}`);

  let updated = 0;
  if (!dryRun) {
    for (const row of plan) {
      const $unset = {};
      const $set = {
        codEligible: false,
        codEnabled: false,
        updatedAt: new Date(),
      };
      if (row.clearSale) {
        $unset["pricing.salePrice"] = "";
        $set["pricing.saleSchedule.enabled"] = false;
      }
      const update = Object.keys($unset).length ? { $set, $unset } : { $set };
      await Product.updateOne({ _id: new mongoose.Types.ObjectId(row._id) }, update);
      updated += 1;
      console.log("fixed", row.slug, row.clearSale ? `sale ${row.sale}→full ${row.regular}` : "cod-only");
    }
  } else {
    for (const row of plan.slice(0, 15)) {
      console.log(
        "would",
        row.slug,
        row.clearSale ? `clear sale ${row.sale} keep regular ${row.regular}` : "cod flags",
      );
    }
    if (plan.length > 15) console.log(`… +${plan.length - 15} more`);
  }

  console.log(JSON.stringify({ dry_run: dryRun, planned: plan.length, updated }, null, 2));
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
