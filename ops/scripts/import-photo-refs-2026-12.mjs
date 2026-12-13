#!/usr/bin/env node
/**
 * CrazzyCars.pk — Product Research Photo Refs (16 PNGs → 8 draft groups)
 *
 * Default: dry-run only. Prices/stock unset. Fitment mostly unverified.
 *
 *   node ops/scripts/import-photo-refs-2026-12.mjs \
 *     --handoff=ops/handoffs/product-research-refs-2026-12
 *   node ... --handoff=... --media-root=/app/media --apply   # drafts + securityHold
 *
 * Never publishes. --publish is refused.
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";

const LIVE_DB = "crazzycars_motorsports";
const BATCH = "CC-PHOTO-REFS-2026-12";
const EXPECTED_IMAGES = 16;
const EXPECTED_PRODUCTS = 8;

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
  try {
    const sharp = await getSharp();
    const meta = await sharp(abs, { failOn: "none" }).metadata();
    return { width: Number(meta.width) || 0, height: Number(meta.height) || 0 };
  } catch {
    return { width: 0, height: 0 };
  }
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
    .slice(0, 70);
  return `${safe}-${role}-${sha.slice(0, 10)}.png`;
}

function holdReasons(row) {
  const hold = [`batch=${BATCH}`, `group=${row.id}`, "price_unset", "stock_unset"];
  if (row.fitmentStatus === "unconfirmed") hold.push("fitment_unconfirmed");
  if (row.fitmentStatus === "partial") hold.push("fitment_partial_needs_merchant");
  for (const c of row.merchantConfirm || []) hold.push(`confirm:${c}`);
  return hold;
}

async function main() {
  if (hasFlag("publish")) {
    console.error("REFUSE --publish. This pack creates drafts only.");
    process.exit(2);
  }
  const handoff = arg("handoff");
  if (!handoff || !fs.existsSync(handoff)) {
    console.error("Missing --handoff=/path/to/product-research-refs-2026-12");
    process.exit(2);
  }
  const dryRun = !hasFlag("apply");
  const mediaRoot = arg("media-root", process.env.MEDIA_ROOT || "/app/media");
  const outDir = arg("out", path.join(handoff, "import-out"));
  fs.mkdirSync(outDir, { recursive: true });

  const catalogue = JSON.parse(fs.readFileSync(path.join(handoff, "CATALOGUE.json"), "utf8"));
  if (!Array.isArray(catalogue) || catalogue.length !== EXPECTED_PRODUCTS) {
    throw new Error(`Expected ${EXPECTED_PRODUCTS} catalogue rows, got ${catalogue?.length}`);
  }

  const imagesDir = path.join(handoff, "images");
  const allFiles = catalogue.flatMap((r) => r.images.map((i) => i.file));
  const uniqueFiles = [...new Set(allFiles)];
  if (uniqueFiles.length !== EXPECTED_IMAGES) {
    throw new Error(`Expected ${EXPECTED_IMAGES} unique images, got ${uniqueFiles.length}`);
  }
  const missing = uniqueFiles.filter((f) => !fs.existsSync(path.join(imagesDir, f)));
  if (missing.length) {
    console.error("MISSING PNGs:", missing.join(", "));
    if (!dryRun) process.exit(2);
  }

  for (const row of catalogue) {
    if (row.pricePkr != null) throw new Error(`${row.id}: price must stay unset`);
    if (row.id === "A" && row.images.length !== 5) throw new Error("A needs 5 images");
    if (row.id === "B" && row.images.length !== 2) throw new Error("B needs 2 images");
    if (row.id === "C" && row.images.length !== 4) throw new Error("C needs 4 images");
  }

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";
  let mongoose = null;
  let Product = null;
  let categoryBySlug = new Map();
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
    for (const slug of ["exterior", "body-kits-extensions"]) {
      const c = await Category.findOne({ slug });
      if (c) categoryBySlug.set(slug, c._id);
    }
    if (!categoryBySlug.has("exterior")) throw new Error("Missing exterior category");
  } else {
    console.warn("No MONGODB_URI — offline plan only");
  }

  const plan = {
    dry_run: dryRun,
    created_at: new Date().toISOString(),
    batch: BATCH,
    missing_pngs: missing,
    db_connected: dbConnected,
    policy: {
      status: "draft",
      securityHold: true,
      price: "unset",
      stock: "unset",
      publish: "refused",
    },
    summary: { creates: 0, updates: 0, conflicts: 0 },
    products: [],
  };

  const mediaProducts = path.join(mediaRoot, "products");

  for (const row of catalogue) {
    const existing = Product
      ? (await Product.findOne({ importKey: row.importKey })) ||
        (await Product.findOne({ slug: row.slug })) ||
        (await Product.findOne({ articleNo: row.articleNo }))
      : null;

    if (existing && existing.importKey && existing.importKey !== row.importKey) {
      plan.summary.conflicts += 1;
      plan.products.push({
        id: row.id,
        disposition: "conflict_refuse",
        slug: row.slug,
        existing_id: String(existing._id),
      });
      continue;
    }

    const stagedImages = [];
    for (const img of row.images) {
      const abs = path.join(imagesDir, img.file);
      const sha = fs.existsSync(abs) ? sha256File(abs) : null;
      const meta = sha ? await pngMeta(abs) : { width: 0, height: 0 };
      const destName = publicFileName(row.slug, img.role, sha || "pending0000");
      stagedImages.push({
        ...img,
        sha256: sha,
        width: meta.width,
        height: meta.height,
        sourceAbs: abs,
        destName,
        destAbs: path.join(mediaProducts, destName),
        destUrl: `/media/products/${destName}`,
      });
    }

    const hold = holdReasons(row);
    const categoryIds = [categoryBySlug.get("exterior")].filter(Boolean);
    const setDoc = {
      name: row.title,
      slug: row.slug,
      articleNo: row.articleNo,
      importKey: row.importKey,
      segment: "car",
      condition: "new",
      shortDescription: row.shortDescription,
      longDescription: `<p>${row.shortDescription}</p><p>${row.fitmentNote}</p><p>Price and stock unset — draft pending merchant confirmation.</p>`,
      pricing: {
        regularPrice: 0,
        salePrice: undefined,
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
      media: {
        images: stagedImages.map((s) => ({
          url: s.destUrl,
          publicId: "",
          isMain: Boolean(s.isMain),
          altText: s.altText,
          label: s.role,
          imageName: row.title,
          width: s.width || undefined,
          height: s.height || undefined,
        })),
        videos: [],
        videoUrl: "",
        videoType: "",
      },
      categories: categoryIds.length ? categoryIds : undefined,
      primaryCategorySlug: row.primaryCategorySlug || "exterior",
      tags: [BATCH, row.importKey, row.group, "draft", "CrazzyCars.pk"],
      isUniversal: false,
      vehicleCompatibility: {
        fitmentType: "unverified",
        universalNote: row.fitmentNote,
        vehicles: [],
        categories: [],
      },
      compatibleCars: [],
      compatibleVehicles: [],
      metaTitle: row.metaTitle,
      metaDescription: row.metaDescription,
      seo: {
        metaTitle: row.metaTitle,
        metaDescription: row.metaDescription,
        metaKeywords: [],
        excludeFromMerchantFeed: true,
        excludeFromSitemap: true,
        excludeFromListings: true,
        robots: "noindex,nofollow",
      },
      status: "draft",
      securityHold: true,
      securityHoldReason: `${BATCH} hold: ${hold.slice(0, 8).join("; ")}`,
      featured: false,
      isFeatured: false,
      isDeal: false,
      newArrival: false,
      codEligible: true,
      codEnabled: true,
      vendor: "CrazzyCars.pk",
      metadata: {
        batch_id: BATCH,
        catalogue_id: row.id,
        fitment_status: row.fitmentStatus,
        merchant_confirm: row.merchantConfirm || [],
        related_existing_slugs: row.relatedExistingSlugs || [],
        suggested_vehicle_slugs: row.suggestedVehicleSlugs || [],
        source_images: stagedImages.map((s) => ({
          file: s.file,
          role: s.role,
          sha256: s.sha256,
          destUrl: s.destUrl,
        })),
      },
      updatedAt: new Date(),
    };

    if (existing) plan.summary.updates += 1;
    else plan.summary.creates += 1;

    plan.products.push({
      id: row.id,
      disposition: existing ? "draft_update" : "create_draft",
      title: row.title,
      slug: row.slug,
      proposed_url: `https://crazzycars.pk/${row.slug}`,
      image_count: stagedImages.length,
      images: stagedImages.map((s) => ({
        file: s.file,
        role: s.role,
        isMain: s.isMain,
        destUrl: s.destUrl,
        sha256: s.sha256,
      })),
      status: "draft",
      securityHold: true,
      merchantConfirm: row.merchantConfirm,
      relatedExistingSlugs: row.relatedExistingSlugs,
      existing_id: existing ? String(existing._id) : null,
    });

    if (!dryRun) {
      if (missing.length) throw new Error("REFUSE apply with missing PNGs");
      fs.mkdirSync(mediaProducts, { recursive: true });
      for (const s of stagedImages) {
        if (!fs.existsSync(s.sourceAbs)) throw new Error(`missing ${s.file}`);
        if (!fs.existsSync(s.destAbs)) fs.copyFileSync(s.sourceAbs, s.destAbs);
        if (sha256File(s.destAbs) !== s.sha256) throw new Error(`post-copy sha ${s.destName}`);
        await writeDerivatives(s.destAbs);
      }
      if (existing) {
        await Product.updateOne(
          { _id: existing._id },
          { $set: { ...setDoc, createdAt: existing.createdAt || new Date() } }
        );
        console.log("updated_draft", row.slug);
      } else {
        await Product.insertOne({ ...setDoc, createdAt: new Date() });
        console.log("created_draft", row.slug);
      }
    }
  }

  const planPath = path.join(outDir, dryRun ? "plan-dry-run.json" : "plan-applied.json");
  fs.writeFileSync(planPath, JSON.stringify(plan, null, 2));

  const md = [];
  md.push(`# Photo Refs 2026-12 — ${dryRun ? "DRY-RUN" : "APPLIED DRAFTS"}`);
  md.push("");
  md.push(`- Batch: \`${BATCH}\``);
  md.push(`- Live DB writes: **${dryRun ? "none" : "drafts only"}**`);
  md.push(`- Publish: **refused**`);
  md.push(`- Missing PNGs: ${missing.length ? missing.join(", ") : "none"}`);
  md.push("");
  md.push(`| ID | Title | Slug | Images | Status |`);
  md.push(`| --- | --- | --- | ---: | --- |`);
  for (const p of plan.products) {
    md.push(
      `| ${p.id} | ${p.title || p.disposition} | \`${p.slug}\` | ${p.image_count ?? 0} | ${p.status || p.disposition} |`
    );
  }
  md.push("");
  md.push(`Plan JSON: \`${planPath}\``);
  const mdPath = path.join(outDir, dryRun ? "REPORT-dry-run.md" : "REPORT-applied.md");
  fs.writeFileSync(mdPath, md.join("\n") + "\n");
  console.log(md.join("\n"));

  if (dbConnected) await mongoose.disconnect();
  if (missing.length) process.exitCode = 3;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
