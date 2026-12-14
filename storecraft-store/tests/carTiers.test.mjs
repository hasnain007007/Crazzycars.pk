import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CAR_TIER_MATCHES,
  TIER1_CAR_SLUGS,
  TIER2_CAR_SLUGS,
  TIER3_CAR_SLUGS,
  carSlugFromProductSlug,
  parentSlugForStyleKey,
  tierForCarSlug,
} from "../config/carTiers.js";
import {
  isWeakTier1Product,
  policyForProduct,
  robotsForProduct,
  shouldDelistFromDiscovery,
  isTier1PerCarSitemapProduct,
  shouldExcludeFromMerchantFeed,
  merchantItemGroupId,
} from "../lib/seo/carTierPolicy.js";

describe("carTiers config", () => {
  it("has exactly one tier per listed slug", () => {
    const seen = new Set();
    for (const row of CAR_TIER_MATCHES) {
      assert.ok(row.primaryCarSlug, row.label);
      assert.ok([1, 2, 3].includes(row.tier), row.label);
      assert.equal(seen.has(row.primaryCarSlug), false, `duplicate ${row.primaryCarSlug}`);
      seen.add(row.primaryCarSlug);
    }
  });

  it("maps owner labels to expected tiers", () => {
    assert.equal(tierForCarSlug("honda-civic-x-2016-2021"), 1);
    assert.equal(tierForCarSlug("kia-sportage-2019-2024"), 2);
    assert.equal(tierForCarSlug("honda-civic-eg-1994-1995"), 3);
    assert.equal(tierForCarSlug("kia-sorento-2021-2024"), 3);
    assert.equal(tierForCarSlug("kia-sorento-hev-2025-present"), 3);
    assert.equal(tierForCarSlug("mg-hs-2020-2025"), 2);
    assert.equal(tierForCarSlug("deepal-s05-2024-present"), 2);
  });

  it("defaults unlisted generations to tier 2", () => {
    assert.equal(tierForCarSlug("some-future-batman-car-2099"), 2);
  });

  it("resolves product URL prefixes to primaryCarSlug", () => {
    assert.equal(
      carSlugFromProductSlug("honda-city-2021-2026-carbon-look-batman-front-splitter"),
      "honda-city-2021-present"
    );
    assert.equal(
      carSlugFromProductSlug("suzuki-swift-2022-2026-carbon-look-batman-front-splitter"),
      "suzuki-swift-2025-present"
    );
    assert.equal(
      carSlugFromProductSlug("honda-civic-6th-gen-1996-2000-carbon-look-side-skirts"),
      "honda-civic-ek-1996-2000"
    );
  });

  it("Batman tier 3 redirects to Batman parent; tier 2 is noindex", () => {
    const t3 = policyForProduct("honda-civic-eg-1994-1995-carbon-look-batman-front-splitter");
    assert.equal(t3.tier, 3);
    assert.equal(t3.apply, "full");
    assert.equal(t3.action, "redirect");
    assert.equal(t3.redirectTarget, "/car-front-bumper-splitter-abs-plastic-3pcs");

    const t2 = policyForProduct("kia-sportage-2019-2024-carbon-look-batman-front-splitter");
    assert.equal(t2.tier, 2);
    assert.equal(t2.action, "noindex");
    assert.equal(t2.includeInSitemap, false);

    const t1 = policyForProduct("honda-civic-x-2016-2021-carbon-look-batman-front-splitter");
    assert.equal(t1.tier, 1);
    assert.equal(t1.action, "index");
  });

  it("other R3 styles: tier 1 unchanged; tier 3 redirects to that style parent", () => {
    const t1 = policyForProduct("honda-civic-x-2016-2021-smooth-black-front-splitter");
    assert.equal(t1.tier, 1);
    assert.equal(t1.apply, "safe");
    assert.equal(t1.action, "unchanged");

    const t3 = policyForProduct("honda-civic-eg-1994-1995-smooth-black-front-splitter");
    assert.equal(t3.tier, 3);
    assert.equal(t3.action, "redirect");
    assert.equal(
      t3.redirectTarget,
      "/universal-front-splitter-style-4-gloss-black-canard-3pcs"
    );
  });

  it("exposes tier slug lists", () => {
    assert.ok(TIER1_CAR_SLUGS.includes("honda-civic-x-2016-2021"));
    assert.ok(TIER2_CAR_SLUGS.includes("honda-fit-gp5-2013-2017"));
    assert.ok(TIER3_CAR_SLUGS.includes("jaecoo-j7-shsp-premium-2025-present"));
    assert.equal(parentSlugForStyleKey("carbon-look-batman-rear-splitter-pair"), "carbon-look-batman-rear-splitter-pair");
  });

  it("tier-1 Batman stays indexable with photo + fits; weak without photo", () => {
    const strong = {
      slug: "honda-civic-x-2016-2021-carbon-look-batman-front-splitter",
      primaryCarSlug: "honda-civic-x-2016-2021",
      media: { images: [{ url: "/media/products/civic-x-main.jpg" }] },
    };
    assert.equal(isWeakTier1Product(strong), false);
    assert.deepEqual(robotsForProduct(strong), { index: true, follow: true });

    const weak = {
      slug: "honda-civic-x-2016-2021-carbon-look-batman-front-splitter",
      primaryCarSlug: "honda-civic-x-2016-2021",
      media: { images: [] },
      onCarPreviews: [],
    };
    assert.equal(isWeakTier1Product(weak), true);
    assert.deepEqual(robotsForProduct(weak), { index: false, follow: true });
    assert.equal(shouldDelistFromDiscovery(weak), true);
  });

  it("tier-2 Batman is noindex and delisted", () => {
    const t2 = {
      slug: "kia-sportage-2019-2024-carbon-look-batman-front-splitter",
      primaryCarSlug: "kia-sportage-2019-2024",
    };
    assert.deepEqual(robotsForProduct(t2), { index: false, follow: true });
    assert.equal(shouldDelistFromDiscovery(t2), true);
  });

  it("tier-1 per-car PDPs are sitemap-per-car only; mains are not", () => {
    const perCar = {
      slug: "honda-civic-x-2016-2021-carbon-look-batman-front-splitter",
      primaryCarSlug: "honda-civic-x-2016-2021",
      media: { images: [{ url: "/media/products/civic-x-main.jpg" }] },
    };
    assert.equal(isTier1PerCarSitemapProduct(perCar), true);
    assert.equal(
      isTier1PerCarSitemapProduct({
        slug: "car-front-bumper-splitter-abs-plastic-3pcs",
        media: { images: [{ url: "/x.jpg" }] },
      }),
      false
    );
  });

  it("feed: tier 3 out; tier 2 needs photo; clones share parent item_group_id", () => {
    const t3 = {
      slug: "jaecoo-j7-shsp-premium-2025-present-carbon-look-batman-front-splitter",
      primaryCarSlug: "jaecoo-j7-shsp-premium-2025-present",
    };
    assert.equal(shouldExcludeFromMerchantFeed(t3), true);

    const t2NoPhoto = {
      slug: "kia-sportage-2019-2024-carbon-look-batman-front-splitter",
      primaryCarSlug: "kia-sportage-2019-2024",
      media: { images: [] },
    };
    assert.equal(shouldExcludeFromMerchantFeed(t2NoPhoto), true);

    const t2Photo = {
      slug: "kia-sportage-2019-2024-carbon-look-batman-front-splitter",
      primaryCarSlug: "kia-sportage-2019-2024",
      media: { images: [{ url: "/media/products/sportage.jpg" }] },
    };
    assert.equal(shouldExcludeFromMerchantFeed(t2Photo), false);

    assert.equal(
      merchantItemGroupId({
        slug: "honda-civic-x-2016-2021-carbon-look-batman-front-splitter",
        primaryCarSlug: "honda-civic-x-2016-2021",
      }),
      "car-front-bumper-splitter-abs-plastic-3pcs"
    );
  });
});
