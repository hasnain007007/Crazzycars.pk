import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";

// Temp media folder shared by the admin optimiser and the store resolver (both read MEDIA_ROOT).
const root = mkdtempSync(path.join(os.tmpdir(), "cc-media-"));
process.env.MEDIA_ROOT = root;
mkdirSync(path.join(root, "products"), { recursive: true });

const require = createRequire(new URL("../storecraft-admin/package.json", import.meta.url));
const sharp = require("sharp");

await import("./admin-alias-loader.mjs");
const { optimiseProductPhoto } = await import("../storecraft-admin/lib/mediaStorage.js");
const {
  pdpImageUrlExisting,
  galleryImageUrlExisting,
  galleryImageUrl1200Existing,
  thumbImageUrlExisting,
} = await import("../storecraft-store/lib/resolveLocalMedia.js");

const file = (name) => path.join(root, "products", name);
const size = (name) => statSync(file(name)).size;

test("heavy PNG gets -400, -sm, -800 and -1200 copies; original untouched; pages use the copies", async () => {
  // Random pixels so the PNG is genuinely large (like the 1.5–7.5 MB uploads on the live site).
  const raw = randomBytes(2000 * 1500 * 3);
  await sharp(raw, { raw: { width: 2000, height: 1500, channels: 3 } }).png().toFile(file("heavy-photo.png"));
  const before = readFileSync(file("heavy-photo.png"));

  const r = await optimiseProductPhoto("https://crazzycars.pk/media/products/heavy-photo.png");
  assert.equal(r.status, "built");
  assert.deepEqual(r.built, ["400", "sm", "800", "1200", "original"]);
  // Heavy original → lighter JPEG beside it, same name stem, ≤1600 px, original file kept.
  assert.equal(r.lighterUrl, "https://crazzycars.pk/media/products/heavy-photo.jpg");
  assert.ok(r.lighterBytes > 0 && r.lighterBytes <= r.masterBytes * 0.6, `${r.lighterBytes} vs ${r.masterBytes}`);
  const jpg = await sharp(file("heavy-photo.jpg")).metadata();
  assert.equal(jpg.format, "jpeg");
  assert.ok(jpg.width <= 1600 && jpg.height <= 1600, `jpg is ${jpg.width}x${jpg.height}`);
  assert.ok(r.pageBytes < r.masterBytes / 2, `page copy ${r.pageBytes} should be far smaller than ${r.masterBytes}`);
  assert.deepEqual(readFileSync(file("heavy-photo.png")), before, "original must not change");

  const card = await sharp(file("heavy-photo-400.webp")).metadata();
  assert.equal(card.width, 400);
  assert.equal(card.height, 400);
  const mid = await sharp(file("heavy-photo-800.webp")).metadata();
  assert.ok(mid.width <= 800 && mid.height <= 800, `-800 is ${mid.width}x${mid.height}`);
  const large = await sharp(file("heavy-photo-1200.webp")).metadata();
  assert.ok(large.width <= 1200 && large.height <= 1200, `-1200 is ${large.width}x${large.height}`);

  // Second run builds nothing, but still reports the lighter original so products can be repointed.
  const again = await optimiseProductPhoto("/media/products/heavy-photo.png");
  assert.equal(again.status, "ok");
  assert.equal(again.lighterUrl, "/media/products/heavy-photo.jpg");
  // The JPEG shares the stem, so the store still finds the same copies from the new URL.
  assert.equal(thumbImageUrlExisting("/media/products/heavy-photo.jpg"), "/media/products/heavy-photo-400.webp");

  assert.equal(pdpImageUrlExisting("/media/products/heavy-photo.png"), "/media/products/heavy-photo-800.webp");
  assert.equal(galleryImageUrlExisting("/media/products/heavy-photo.png"), "/media/products/heavy-photo-800.webp");
  assert.equal(galleryImageUrl1200Existing("/media/products/heavy-photo.png"), "/media/products/heavy-photo-1200.webp");
  assert.equal(thumbImageUrlExisting("/media/products/heavy-photo.png"), "/media/products/heavy-photo-400.webp");
});

test("a flat-colour graphic never gets a page copy heavier than the original", async () => {
  // Small, highly compressible PNG (logo / graphic style). Lossy WebP alone made the
  // -800 copy 1.7x and the -1200 copy 7x heavier than this master.
  const flat = Buffer.alloc(2000 * 1500 * 3);
  for (let i = 0; i < flat.length; i++) flat[i] = (i * 2654435761) % 251;
  await sharp(flat, { raw: { width: 2000, height: 1500, channels: 3 } }).png().toFile(file("pattern.png"));
  const master = size("pattern.png");

  const r = await optimiseProductPhoto("/media/products/pattern.png");
  assert.ok(r.built.includes("800") && r.built.includes("1200"));
  assert.ok(size("pattern-800.webp") <= master, `-800 ${size("pattern-800.webp")} > master ${master}`);
  // -1200 of this synthetic noise cannot beat the PNG, but must stay far below lossy (≈379 KB).
  assert.ok(size("pattern-1200.webp") < master * 2.5, `-1200 ${size("pattern-1200.webp")} vs master ${master}`);
  assert.equal(pdpImageUrlExisting("/media/products/pattern.png"), "/media/products/pattern-800.webp");
});

test("small photos are never enlarged; missing and non-product files are reported", async () => {
  await sharp({ create: { width: 600, height: 600, channels: 3, background: "#c41e1e" } })
    .webp()
    .toFile(file("small.webp"));
  const r = await optimiseProductPhoto("/media/products/small.webp");
  assert.equal(r.status, "built");
  for (const s of ["800", "1200", "sm"]) {
    const m = await sharp(file(`small-${s}.webp`)).metadata();
    assert.ok(m.width <= 600 && m.height <= 600, `-${s} was enlarged to ${m.width}x${m.height}`);
  }
  assert.equal((await optimiseProductPhoto("/media/products/nope.png")).status, "missing");
  assert.equal((await optimiseProductPhoto("/media/categories/x.png")).status, "skipped");
  assert.equal((await optimiseProductPhoto("/media/products/small-1200.webp")).status, "skipped");
  assert.ok(existsSync(file("small.webp")) && size("small.webp") > 0);
});

test("transparent cut-out original → JPEG on white, not black", async () => {
  const w = 1400, h = 1400;
  const px = randomBytes(w * h * 4);
  for (let i = 0; i < px.length; i += 4) {
    const x = (i / 4) % w;
    px[i + 3] = x < w / 2 ? 0 : 255; // left half fully transparent
  }
  await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toFile(file("cutout.png"));
  const r = await optimiseProductPhoto("/media/products/cutout.png");
  assert.equal(r.lighterUrl, "/media/products/cutout.jpg");
  const { data, info } = await sharp(file("cutout.jpg")).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.channels, 3);
  const left = data.subarray(0, 3); // top-left pixel was transparent
  assert.ok(left[0] > 240 && left[1] > 240 && left[2] > 240, `transparent area became ${[...left]}`);
});

test("light originals are left alone", async () => {
  await sharp({ create: { width: 900, height: 900, channels: 3, background: "#222" } })
    .png()
    .toFile(file("light.png"));
  const r = await optimiseProductPhoto("/media/products/light.png");
  assert.equal(r.lighterUrl, "");
  assert.ok(!existsSync(file("light.jpg")));
});

test("products are repointed at the lighter JPEG, guarded by the old value", async () => {
  const { pointProductsAtLighter } = await import("../storecraft-admin/lib/productPhotoRepoint.js");
  const docs = [
    {
      _id: "a",
      media: { images: [{ url: "https://crazzycars.pk/media/products/heavy-photo.png" }, { url: "/media/products/other.webp" }] },
      variationCombinations: [{ image: "/media/products/heavy-photo.png?v=2" }, { image: "" }],
    },
  ];
  const calls = [];
  const Product = {
    find(q) {
      calls.push(["find", q]);
      return { select: () => ({ lean: async () => docs }) };
    },
    async updateOne(filter, update) {
      calls.push(["update", filter, update]);
      return { modifiedCount: 1 };
    },
  };
  const n = await pointProductsAtLighter(Product, "https://crazzycars.pk/media/products/heavy-photo.png", "/media/products/heavy-photo.jpg");
  assert.equal(n, 1);
  const [, filter, update] = calls.find((c) => c[0] === "update");
  assert.deepEqual(update.$set, {
    "media.images.0.url": "https://crazzycars.pk/media/products/heavy-photo.jpg",
    "variationCombinations.0.image": "/media/products/heavy-photo.jpg",
  });
  assert.equal(filter["media.images.0.url"], "https://crazzycars.pk/media/products/heavy-photo.png");
  assert.equal(filter["variationCombinations.0.image"], "/media/products/heavy-photo.png?v=2");
  assert.equal(filter["media.images.1.url"], undefined);
  // Never repoints outside products or to a non-JPEG.
  assert.equal(await pointProductsAtLighter(Product, "/media/brand/logo.png", "/media/brand/logo.jpg"), 0);
  assert.equal(await pointProductsAtLighter(Product, "/media/products/a.png", "/media/products/a.webp"), 0);
});

test("new product uploads: transparent PNG becomes WebP with transparency; logos stay PNG", async () => {
  const { prepareMasterBuffer } = await import("../storecraft-admin/lib/mediaStorage.js");
  const px = randomBytes(800 * 800 * 4);
  const png = await sharp(px, { raw: { width: 800, height: 800, channels: 4 } }).png().toBuffer();
  const prod = await prepareMasterBuffer(png, "kit-1.png", { alphaToWebp: true });
  assert.equal(prod.filename, "kit-1.webp");
  // Random noise is a worst case (real cut-out photos shrink ~10×); it must still be smaller.
  assert.ok(prod.buffer.length < png.length, `${prod.buffer.length} vs ${png.length}`);
  const meta = await sharp(prod.buffer).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.hasAlpha, true);
  const logo = await prepareMasterBuffer(png, "logo.png");
  assert.equal(logo.filename, "logo.png");
});

test("admin lists and shop cart rows ask for the 400 px copy, with the original as fallback", async () => {
  const { mediaThumb, thumbProps } = await import("../storecraft-admin/lib/mediaThumb.js");
  assert.equal(mediaThumb("https://crazzycars.pk/media/products/a-b.png"), "https://crazzycars.pk/media/products/a-b-400.webp");
  assert.equal(mediaThumb("/media/products/a.webp?v=3"), "/media/products/a-400.webp");
  assert.equal(mediaThumb("/media/products/a.png", 800), "/media/products/a-800.webp");
  assert.equal(mediaThumb("/media/categories/c.png", 800), "/media/categories/c-400.webp");
  assert.equal(mediaThumb("/media/products/a-400.webp"), "/media/products/a-400.webp");
  assert.equal(mediaThumb("https://res.cloudinary.com/x/image/upload/a.png"), "https://res.cloudinary.com/x/image/upload/a.png");
  assert.equal(mediaThumb("/media/banners/b.png"), "/media/banners/b.png");
  assert.equal(mediaThumb(""), "");
  const p = thumbProps("/media/products/z.png");
  const img = { dataset: {}, src: p.src };
  p.onError({ currentTarget: img });
  assert.equal(img.src, "/media/products/z.png");
  img.src = "broken";
  p.onError({ currentTarget: img });
  assert.equal(img.src, "broken", "falls back only once");

  const { thumbImgProps } = await import("../storecraft-store/lib/thumbImg.js");
  assert.equal(thumbImgProps("https://crazzycars.pk/media/products/a.png").src, "/media/products/a-400.webp");
  assert.equal(thumbImgProps("https://example.com/x.png").src, "https://example.com/x.png");
});
