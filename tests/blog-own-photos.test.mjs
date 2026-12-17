import test from "node:test";
import assert from "node:assert/strict";
import { ownBlogPhoto, resolveBlogCover } from "../storecraft-store/lib/blogCover.js";

test("the three wrong blog photos become our own, any other photo is left alone", () => {
  for (const old of [
    "/media/products/honda-city-2021-2026-tpe-floor-mats-premium-1-a320428bb9.webp",
    "/media/products/honda-city-2021-2025-modulo-style-body-kit-fibreglass-1-66b4479da4.webp",
    "/media/products/car-door-welcome-logo-lights-1-fa56483fee.jpg",
  ]) {
    const out = ownBlogPhoto({ url: `https://crazzycars.pk${old}`, altText: "old" });
    assert.notEqual(out.altText, "old");
    assert.match(out.url, /^https:\/\/crazzycars\.pk\/media\/products\/.+\.jpg$/);
    assert.ok(!out.url.includes(old));
    assert.match(resolveBlogCover({ featuredImage: { url: old } }).url, /^\/media\/products\//);
  }
  const mine = { url: "/media/products/new-photo.jpg", altText: "chosen in admin" };
  assert.equal(ownBlogPhoto(mine), mine);
  assert.equal(ownBlogPhoto(undefined), undefined);
});
