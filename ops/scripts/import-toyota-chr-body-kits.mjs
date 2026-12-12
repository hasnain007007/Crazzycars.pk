#!/usr/bin/env node
/**
 * CrazzyCars.pk — Toyota C-HR Complete Body Kits (White + Red)
 *
 * Exactly two draft parents. Price PKR 17,000. Fitment years NOT invented
 * (fitmentType=unverified; no C-HR vehicle catalog row exists). Stock unset.
 *
 * Usage (admin/store container, DB crazzycars_motorsports only):
 *   node ops/scripts/import-toyota-chr-body-kits.mjs \
 *     --handoff=ops/handoffs/toyota-chr-body-kits-2026-12
 *   node ... --handoff=... --media-root=/app/media --apply
 *   node ... --handoff=... --media-root=/app/media --apply --publish  # owner-only
 *
 * Default is dry-run. --apply writes media + Mongo drafts. --publish clears hold
 * and sets status=active (requires explicit approval).
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";

const LIVE_DB = "crazzycars_motorsports";
const BATCH = "CC-CHR-BODY-KITS-2026-12";
const EXPECTED_PRODUCTS = 2;
const EXPECTED_IMAGES = 5;
const CAT_SLUGS = ["body-kits-extensions", "exterior"];

function arg(name, fallback = "") {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}
function sha256File(p) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
}
function shortHash(sha) {
  return String(sha).slice(0, 10);
}
function dbNameFromUri(uri) {
  const m = String(uri || "").match(/\/([^/?]+)(\?|$)/);
  return m ? decodeURIComponent(m[1]) : "";
}

async function getSharp() {
  return (await import("sharp")).default;
}

async function pngMeta(abs) {
  const sharp = await getSharp();
  const meta = await sharp(abs, { failOn: "none" }).metadata();
  return {
    width: Number(meta.width) || 0,
    height: Number(meta.height) || 0,
  };
}

async function writeDerivatives(destAbs) {
  try {
    const sharp = await getSharp();
    const stem = destAbs.replace(/\.(png|jpe?g|webp)$/i, "");
    for (const [suf, size, q] of [
      ["-sm", 200, 70],
      ["-400", 400, 72],
      ["-800", 1000, 78],
      ["-1200", 1200, 80],
    ]) {
      const out = `${stem}${suf}.webp`;
      if (fs.existsSync(out)) continue;
      await sharp(destAbs, { failOn: "none" })
        .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
        .webp({ quality: q, effort: 4 })
        .toFile(out);
    }
  } catch (err) {
    console.warn("derivative_failed", path.basename(destAbs), String(err?.message || err));
  }
}

function publicFileName(slug, role, sha) {
  const safe = String(slug || "product")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return `${safe}-${role}-${sha.slice(0, 10)}.png`;
}

function buildLongDescription(row) {
  const includes = row.includes.map((x) => `<li>${x}</li>`).join("");
  return [
    `<p>${row.shortDescription}</p>`,
    `<h2>What’s included</h2>`,
    `<ul>${includes}</ul>`,
    `<p>Confirm the physical kit against your Toyota C-HR before ordering. Fitment year and generation are not verified in this listing.</p>`,
    `<p><a href="/categories/body-kits-extensions">Body Kits &amp; Extensions</a></p>`,
  ].join("\n");
}

function holdReasons(row, imageReady) {
  const hold = [];
  if (!imageReady) hold.push("source_pngs_missing");
  hold.push("fitment_years_unverified_no_chr_vehicle_catalog");
  hold.push("stock_quantity_not_supplied");
  hold.push("awaiting_owner_publish_approval");
  if (row.id === "chr-bk-red") hold.push("red_kit_excludes_side_skirts_by_brief");
  return hold;
}

async function main() {
  const handoff = arg("handoff");
  if (!handoff || !fs.existsSync(handoff)) {
    console.error("Missing --handoff=/path/to/toyota-chr-body-kits-2026-12");
    process.exit(2);
  }
  const dryRun = !hasFlag("apply");
  const publish = hasFlag("publish");
  if (publish && dryRun) {
    console.error("--publish requires --apply");
    process.exit(2);
  }

  const mediaRoot = arg("media-root", process.env.MEDIA_ROOT || "/app/media");
  const outDir = arg("out", path.join(handoff, "import-out"));
  fs.mkdirSync(outDir, { recursive: true });

  const cataloguePath = path.join(handoff, "CATALOGUE.json");
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, "utf8"));
  if (!Array.isArray(catalogue) || catalogue.length !== EXPECTED_PRODUCTS) {
    throw new Error(`Expected ${EXPECTED_PRODUCTS} catalogue rows, got ${catalogue?.length}`);
  }

  const imagesDir = path.join(handoff, "images");
  const expectedFiles = catalogue.flatMap((r) => r.images.map((i) => i.file));
  if (expectedFiles.length !== EXPECTED_IMAGES) {
    throw new Error(`Expected ${EXPECTED_IMAGES} image slots, got ${expectedFiles.length}`);
  }

  const missing = expectedFiles.filter((f) => !fs.existsSync(path.join(imagesDir, f)));
  const imageReady = missing.length === 0;

  if (!imageReady) {
    console.warn(`MISSING PNGs (${missing.length}/${EXPECTED_IMAGES}):`);
    for (const f of missing) console.warn(`  - ${f}`);
    if (!dryRun) {
      console.error("REFUSE --apply while source PNGs are missing. Drop files into images/ first.");
      process.exit(2);
    }
  }

  // Enrich rows with sha/meta when present
  const rows = [];
  for (const row of catalogue) {
    if (Number(row.pricePkr) !== 17000) throw new Error(`price must be 17000 for ${row.id}`);
    if (row.id === "chr-bk-white" && row.images.length !== 3) throw new Error("white needs 3 images");
    if (row.id === "chr-bk-red" && row.images.length !== 2) throw new Error("red needs 2 images");
    if (row.id === "chr-bk-red" && row.includes.includes("side skirts kit")) {
      throw new Error("red must not include side skirts");
    }

    const imgs = [];
    for (const img of row.images) {
      const abs = path.join(imagesDir, img.file);
      if (!fs.existsSync(abs)) {
        imgs.push({ ...img, _abs: abs, _sha: null, width: 0, height: 0 });
        continue;
      }
      const sha = sha256File(abs);
      let width = 0;
      let height = 0;
      try {
        const m = await pngMeta(abs);
        width = m.width;
        height = m.height;
      } catch {
        /* dry-run without sharp is ok */
      }
      imgs.push({ ...img, _abs: abs, _sha: sha, width, height });
    }
    rows.push({ ...row, _images: imgs, _hold: holdReasons(row, imageReady) });
  }

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";
  let mongoose = null;
  let Product = null;
  let categoryIds = [];
  let dbConnected = false;

  if (uri) {
    if (dbNameFromUri(uri) && dbNameFromUri(uri) !== LIVE_DB) {
      console.error(`REFUSE DB ${dbNameFromUri(uri)}`);
      process.exit(2);
    }
    mongoose = (await import("mongoose")).default;
    await mongoose.connect(uri);
    if (mongoose.connection.db.databaseName !== LIVE_DB) {
      console.error(`REFUSE connected ${mongoose.connection.db.databaseName}`);
      process.exit(2);
    }
    dbConnected = true;
    Product = mongoose.connection.db.collection("products");
    const Category = mongoose.connection.db.collection("categories");
    for (const slug of CAT_SLUGS) {
      const c = await Category.findOne({ slug });
      if (!c) throw new Error(`Missing category ${slug}`);
      categoryIds.push(c._id);
    }
  } else {
    console.warn("No MONGODB_URI — writing offline plan only (no live slug checks).");
  }

  const plan = {
    dry_run: dryRun,
    publish,
    created_at: new Date().toISOString(),
    batch: BATCH,
    image_ready: imageReady,
    missing_pngs: missing,
    db_connected: dbConnected,
    policy: {
      products: EXPECTED_PRODUCTS,
      price_pkr: 17000,
      stock: "unset_qty_0",
      fitment: "unverified_no_years",
      vehicle_catalog_chr: "absent_do_not_invent",
      default_status: publish ? "active" : "draft",
      security_hold: !publish,
      categories: CAT_SLUGS,
      note: "Prompt Category Body Kits > Toyota > C-HR has no subcategory/vehicle page; mapped to body-kits-extensions + exterior only.",
    },
    summary: {
      creates: 0,
      updates: 0,
      skipped: 0,
      slug_conflicts: 0,
    },
    products: [],
  };

  const mediaProducts = path.join(mediaRoot, "products");

  for (const row of rows) {
    const existing = Product
      ? (await Product.findOne({ importKey: row.importKey })) ||
        (await Product.findOne({ articleNo: row.articleNo })) ||
        (await Product.findOne({ slug: row.slug })) ||
        (await Product.findOne({ "inventory.sku": row.articleNo }))
      : null;

    if (existing && existing.importKey && existing.importKey !== row.importKey) {
      plan.summary.slug_conflicts += 1;
      plan.products.push({
        id: row.id,
        disposition: "conflict_refuse",
        slug: row.slug,
        existing_id: String(existing._id),
        existing_importKey: existing.importKey || "",
        reason: "slug/sku owned by different importKey",
      });
      continue;
    }

    const stagedImages = row._images.map((img) => {
      const sha = img._sha || "pending0000";
      const destName = publicFileName(row.slug, img.role, sha);
      return {
        source: img.file,
        role: img.role,
        destName,
        destAbs: path.join(mediaProducts, destName),
        destUrl: `/media/products/${destName}`,
        isMain: Boolean(img.isMain),
        altText: img.altText,
        width: img.width,
        height: img.height,
        sha256: img._sha,
        sourceAbs: img._abs,
      };
    });

    const mediaImages = stagedImages.map((s) => ({
      url: s.destUrl,
      publicId: "",
      isMain: s.isMain,
      altText: s.altText,
      label: s.role,
      imageName: row.title,
      width: s.width || undefined,
      height: s.height || undefined,
    }));

    const makeLive = Boolean(publish && imageReady);
    const setDoc = {
      name: row.title,
      slug: row.slug,
      articleNo: row.articleNo,
      importKey: row.importKey,
      segment: "car",
      condition: "new",
      shortDescription: row.shortDescription,
      longDescription: buildLongDescription(row),
      pricing: {
        regularPrice: 17000,
        salePrice: 17000,
        costPerItem: 0,
        saleSchedule: { enabled: false },
      },
      inventory: {
        quantity: 0,
        weight: 0,
        weightUnit: "g",
        trackInventory: true,
        allowBackorder: false,
        lowStockThreshold: 0,
        sku: row.articleNo,
      },
      media: { images: mediaImages, videos: [], videoUrl: "", videoType: "" },
      categories: categoryIds.length ? categoryIds : undefined,
      primaryCategorySlug: "body-kits-extensions",
      tags: Array.from(
        new Set([
          BATCH,
          row.importKey,
          "Toyota C-HR",
          "body kit",
          row.color,
          "CrazzyCars.pk",
        ])
      ),
      isUniversal: false,
      isBulky: true,
      codEligible: false,
      codEnabled: false,
      vehicleCompatibility: {
        fitmentType: "unverified",
        universalNote:
          "Listed for Toyota C-HR appearance reference only — generation/year fitment is not verified. Confirm against your car before ordering.",
        vehicles: [],
        categories: [],
      },
      compatibleCars: [],
      compatibleVehicles: [],
      primaryCarSlug: "",
      metaTitle: row.metaTitle,
      metaDescription: row.metaDescription,
      seo: {
        metaTitle: row.metaTitle,
        metaDescription: row.metaDescription,
        metaKeywords: ["Toyota C-HR body kit", "C-HR body kit Pakistan", row.color.toLowerCase()],
        excludeFromMerchantFeed: !makeLive,
        excludeFromSitemap: !makeLive,
        excludeFromListings: !makeLive,
        robots: makeLive ? "index,follow" : "noindex,nofollow",
      },
      status: makeLive ? "active" : "draft",
      securityHold: !makeLive,
      securityHoldReason: makeLive ? "" : `${BATCH} hold: ${row._hold.join("; ")}`,
      featured: false,
      isFeatured: false,
      isDeal: false,
      newArrival: false,
      vendor: "CrazzyCars.pk",
      metadata: {
        batch_id: BATCH,
        catalogue_id: row.id,
        color: row.color,
        includes: row.includes,
        hold_reasons: row._hold,
        pricing_source: "owner_brief_pkr_17000",
        currency: "PKR",
        source_images: stagedImages.map((s) => ({
          file: s.source,
          role: s.role,
          sha256: s.sha256,
          destUrl: s.destUrl,
        })),
      },
      updatedAt: new Date(),
    };

    const disposition = existing ? "draft_update" : "create_draft";
    if (existing) plan.summary.updates += 1;
    else plan.summary.creates += 1;

    plan.products.push({
      id: row.id,
      disposition: makeLive ? (existing ? "publish_update" : "publish_create") : disposition,
      title: row.title,
      slug: row.slug,
      proposed_url: `https://crazzycars.pk/${row.slug}`,
      articleNo: row.articleNo,
      importKey: row.importKey,
      pricePkr: 17000,
      image_count: stagedImages.length,
      images: stagedImages.map((s) => ({
        order: s.role,
        source: s.source,
        destUrl: s.destUrl,
        isMain: s.isMain,
        altText: s.altText,
        sha256: s.sha256,
      })),
      status: setDoc.status,
      securityHold: setDoc.securityHold,
      hold_reasons: row._hold,
      existing_id: existing ? String(existing._id) : null,
      live_exists: Boolean(existing),
    });

    if (!dryRun) {
      if (!imageReady) throw new Error("unreachable: apply blocked without images");
      fs.mkdirSync(mediaProducts, { recursive: true });
      for (const s of stagedImages) {
        if (!fs.existsSync(s.sourceAbs)) throw new Error(`missing ${s.source}`);
        if (!fs.existsSync(s.destAbs)) fs.copyFileSync(s.sourceAbs, s.destAbs);
        if (sha256File(s.destAbs) !== s.sha256) throw new Error(`post-copy sha ${s.destName}`);
        await writeDerivatives(s.destAbs);
      }
      if (existing) {
        const { categories, ...rest } = setDoc;
        const $set = { ...rest };
        if (categories) $set.categories = categories;
        await Product.updateOne(
          { _id: existing._id },
          { $set: { ...$set, createdAt: existing.createdAt || new Date() } }
        );
        console.log("updated", row.slug, String(existing._id));
      } else {
        await Product.insertOne({ ...setDoc, createdAt: new Date() });
        console.log("created", row.slug);
      }
    }
  }

  const planPath = path.join(outDir, dryRun ? "plan-dry-run.json" : "plan-applied.json");
  fs.writeFileSync(planPath, JSON.stringify(plan, null, 2));

  const md = [];
  md.push(`# Toyota C-HR Body Kits — Import Plan`);
  md.push("");
  md.push(`- Generated: ${plan.created_at}`);
  md.push(`- Mode: **${dryRun ? "DRY-RUN (staged only)" : publish ? "APPLY + PUBLISH" : "APPLY drafts"}**`);
  md.push(`- Image pack ready: **${imageReady ? "yes" : "NO — missing PNGs"}**`);
  if (missing.length) {
    md.push(`- Missing: ${missing.map((f) => `\`${f}\``).join(", ")}`);
  }
  md.push(`- Live DB writes: **${dryRun ? "none" : "yes"}**`);
  md.push("");
  md.push(`| Title | Slug | Price | Images | Status |`);
  md.push(`| --- | --- | ---: | ---: | --- |`);
  for (const p of plan.products) {
    md.push(
      `| ${p.title || p.id} | \`${p.slug}\` | ${p.pricePkr ?? ""} | ${p.image_count ?? 0} | ${p.status || p.disposition} |`
    );
  }
  md.push("");
  md.push(`## Approvals still required`);
  md.push(`1. Supply the five exact PNGs into \`images/\`.`);
  md.push(`2. Explicit OK to run \`--apply\` against production Mongo (draft + securityHold).`);
  md.push(`3. Explicit OK to \`--publish\` (clear hold, status=active).`);
  md.push(`4. Optional: add Toyota C-HR vehicle catalog page (not invented by this pack).`);
  md.push("");
  md.push(`Plan JSON: \`${planPath}\``);

  const mdPath = path.join(outDir, dryRun ? "REPORT-dry-run.md" : "REPORT-applied.md");
  fs.writeFileSync(mdPath, md.join("\n") + "\n");
  console.log(md.join("\n"));
  console.log(`\nWrote ${planPath}`);
  console.log(`Wrote ${mdPath}`);

  if (dbConnected) await mongoose.disconnect();
  if (!imageReady) process.exitCode = 3;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
