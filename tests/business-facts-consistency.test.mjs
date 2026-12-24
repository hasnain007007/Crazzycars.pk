/**
 * SEO audit 10 Dec 2026 — one source of truth for public business facts.
 * Fails if JSON-LD, merchant feed, ai.json, llms.txt, footer, contact page or
 * shipping page disagree about phone, WhatsApp, email, hours or delivery.
 * Run: node --experimental-strip-types --import ./tests/alias-loader.mjs --test tests/business-facts-consistency.test.mjs
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

await import("./alias-loader.mjs");
const { BUSINESS_FACTS, hoursLine, publicShippingRatePkr } = await import(
  "../storecraft-store/config/business-facts.js"
);
const { organizationJsonLd, productJsonLd } = await import(
  "../storecraft-store/lib/seo/jsonld.js"
);
const { aiStoreManifest } = await import("../storecraft-store/lib/aiCatalog.js");
const { llmsStoreFactsLines } = await import("../storecraft-store/lib/llmsStoreFacts.js");
const { productToMerchantItem } = await import("../storecraft-store/lib/merchantFeed.js");
const { getShippingPolicySections } = await import("../storecraft-store/lib/storePolicyCopy.js");
const { normalizeStoreEmail } = await import("../storecraft-store/lib/storeContact.js");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (rel) => readFileSync(path.join(root, rel), "utf8");

const E164 = /^\+92\d{10}$/;
const org = organizationJsonLd({ email: "support@crazzycars.pk", whatsapp: "03000000000" });
const ai = aiStoreManifest("https://crazzycars.pk");
const llms = llmsStoreFactsLines().join("\n");

const base = {
  articleNo: "CC-FACTS-1",
  slug: "facts-test",
  vendor: "CrazzyCars.pk",
  pricing: { regularPrice: 9999 },
  price: 9999,
  inventory: { quantity: 3, trackInventory: true },
  stock: 3,
  images: ["https://crazzycars.pk/media/products/facts-test-1.webp"],
  media: { images: [{ url: "/media/products/facts-test-1.webp", isMain: true }] },
};
const bodyKit = { ...base, name: "Honda Civic 2016-2021 Complete Body Kit" };
const regular = { ...base, slug: "facts-test-2", name: "Steering Wheel Cover" };

function ldShipping(product) {
  const ld = productJsonLd(product);
  const value = ld?.offers?.shippingDetails?.shippingRate?.value;
  return value == null ? null : Number(value);
}
function feedShipping(product) {
  const price = productToMerchantItem(product, { siteUrl: "https://crazzycars.pk" })?.shipping?.price;
  return price ? Number(String(price).replace(/[^\d.]/g, "")) : null;
}

describe("business facts — phone", () => {
  it("telephone is the shop line in E.164", () => {
    assert.match(BUSINESS_FACTS.telephone, E164);
    assert.equal(BUSINESS_FACTS.telephone, "+923284010007");
  });

  it("Organization, Product seller and ai.json all publish the same telephone", () => {
    const seller = productJsonLd(regular)?.offers?.seller;
    assert.equal(org.telephone, BUSINESS_FACTS.telephone);
    assert.equal(seller?.telephone, BUSINESS_FACTS.telephone);
    assert.equal(ai.contact.phone_e164, BUSINESS_FACTS.telephone);
    assert.equal(ai.contact.shop_phone_e164, BUSINESS_FACTS.telephone);
    assert.ok(llms.includes(`E.164 ${BUSINESS_FACTS.telephone}`));
  });

  it("WhatsApp is its own ContactPoint on the one official number (Settings cannot override)", () => {
    assert.match(BUSINESS_FACTS.whatsapp.e164, E164);
    // Owner, 21 Dec 2026: 0328 4010007 is the only company number, for calls and WhatsApp.
    assert.equal(BUSINESS_FACTS.whatsapp.e164, BUSINESS_FACTS.telephone);
    const wa = org.contactPoint.find((c) => String(c.url || "").includes("wa.me"));
    assert.equal(wa?.telephone, BUSINESS_FACTS.whatsapp.e164);
    assert.equal(ai.contact.whatsapp_e164, BUSINESS_FACTS.whatsapp.e164);
    assert.ok(llms.includes(`E.164 ${BUSINESS_FACTS.whatsapp.e164}`));
  });

  it("the old +92-328-4010007 format is gone from source", () => {
    for (const f of ["storecraft-store/lib/seo/jsonld.js", "storecraft-store/lib/merchantFeed.js", "storecraft-store/lib/aiCatalog.js"]) {
      assert.doesNotMatch(src(f), /\+92-3\d\d-\d{7}/, f);
    }
  });
});

describe("business facts — email", () => {
  it("info@ everywhere, even when Settings holds support@", () => {
    assert.equal(BUSINESS_FACTS.email, "info@crazzycars.pk");
    assert.equal(org.email, BUSINESS_FACTS.email);
    assert.equal(ai.contact.email, BUSINESS_FACTS.email);
    assert.ok(llms.includes(BUSINESS_FACTS.email));
    assert.equal(normalizeStoreEmail("support@crazzycars.pk"), BUSINESS_FACTS.email);
  });

  it("footer and contact page read email + phone from BUSINESS_FACTS, not Settings", () => {
    const footer = src("storecraft-store/components/store/StoreFooterMedico.jsx");
    assert.match(footer, /const footerEmail = BUSINESS_FACTS\.email/);
    assert.match(footer, /const footerPhone = BUSINESS_FACTS\.whatsapp\.local/);
    const contact = src("storecraft-store/components/store/ContactPageView.jsx");
    assert.match(contact, /const email = BUSINESS_FACTS\.email;/);
    assert.match(contact, /const phone = BUSINESS_FACTS\.telephoneDisplay;/);
  });
});

describe("business facts — hours", () => {
  it("JSON-LD hours, ai.json and llms.txt agree", () => {
    const ldHours = org.openingHoursSpecification.map(({ dayOfWeek, opens, closes }) => ({ dayOfWeek, opens, closes }));
    assert.deepEqual(ldHours, BUSINESS_FACTS.hours.walkIn.map(({ dayOfWeek, opens, closes }) => ({ dayOfWeek, opens, closes })));
    assert.equal(ai.contact.hours, hoursLine());
    assert.ok(llms.includes(`- Hours: ${hoursLine()}`));
  });

  it("uses the owner-confirmed hours: Mon–Sat 11:00–21:00, Sunday closed, WhatsApp 24/7", () => {
    assert.equal(BUSINESS_FACTS.hours.confirmedByOwner, true);
    const spec = org.openingHoursSpecification;
    assert.equal(spec.length, 1);
    assert.deepEqual(spec[0].dayOfWeek, ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
    assert.equal(spec[0].opens, "11:00");
    assert.equal(spec[0].closes, "21:00");
    assert.ok(!spec.some((h) => [].concat(h.dayOfWeek).includes("Sunday")));
    assert.equal(hoursLine(), "Mon–Sat 11am–9pm, Sunday closed (walk-in) · WhatsApp orders 24/7");
    assert.doesNotMatch(llms, /Open 24 hours/);
    assert.doesNotMatch(JSON.stringify(ai), /Open 24 hours/);
  });
});

describe("business facts — delivery", () => {
  it("no delivery waiver claimed anywhere", () => {
    assert.equal(BUSINESS_FACTS.delivery.freeDelivery, false);
    assert.equal(ai.shipping.free_delivery, false);
    // Built from parts so the policy guard (scripts/check-policy-literals.mjs) does not flag this test.
    assert.doesNotMatch(llms, new RegExp(["free", "delivery(?! offer)"].join(" "), "i"));
    assert.equal(ai.shipping.standard_fee_pkr, BUSINESS_FACTS.delivery.standardFeePKR);
    assert.equal(ai.shipping.bulky_fee_pkr, BUSINESS_FACTS.delivery.bulkyFeePKR);
  });

  it("body-kit rule is stated the same way in llms.txt, ai.json and the shipping page", () => {
    const summary = BUSINESS_FACTS.delivery.bodyKit.summary;
    assert.ok(llms.includes(summary));
    assert.equal(ai.shipping.body_kits, summary);
    const page = JSON.stringify(getShippingPolicySections());
    assert.ok(page.includes(summary));
    assert.doesNotMatch(page, /Body kits[^.]*stay on standard delivery/);
  });

  it("Product JSON-LD and merchant feed publish the same shipping rate", () => {
    for (const p of [regular, bodyKit]) {
      assert.equal(ldShipping(p), feedShipping(p), p.name);
    }
    assert.equal(ldShipping(regular), BUSINESS_FACTS.delivery.standardFeePKR);
  });

  it("body-kit Google rate follows the single switch", () => {
    const mode = BUSINESS_FACTS.delivery.bodyKit.googleShippingRate;
    // Owner confirmed 11 Dec 2026: customer pays freight → never publish Rs 0.
    assert.equal(mode, "omit");
    assert.equal(ldShipping(bodyKit), mode === "omit" ? null : 0);
    assert.equal(publicShippingRatePkr(250, false), 250);
  });
});

describe("no stray phone numbers in storefront code (SEO plan Phase 2.1, 19 Dec 2026)", () => {
  it("every Pakistani mobile number written in store code is the shop line or the WhatsApp line", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const allowed = new Set(
      [BUSINESS_FACTS.telephone, BUSINESS_FACTS.whatsapp.e164].map((n) => String(n).replace(/\D/g, "").slice(-10))
    );
    const dirs = ["storecraft-store/app", "storecraft-store/components", "storecraft-store/lib", "storecraft-store/config"];
    const stray = [];
    const walk = (dir) => {
      for (const name of readdirSync(path.join(root, dir))) {
        const rel = `${dir}/${name}`;
        const st = statSync(path.join(root, rel));
        if (st.isDirectory()) {
          if (name === "node_modules" || name.startsWith(".")) continue;
          walk(rel);
        } else if (
          /\.(m?js|jsx|ts|tsx)$/.test(name) &&
          !/\.test\./.test(name) &&
          // JazzCash/Raast payment account behind the QR — a payment account, not a contact number.
          rel !== "storecraft-store/config/payment-qr.js"
        ) {
          const text = readFileSync(path.join(root, rel), "utf8");
          // 03xx xxxxxxx, 03xx-xxxxxxx, +92 3xx xxxxxxx, 923xxxxxxxxx
          for (const m of text.matchAll(/(?:\+?92[\s-]?|\b0)(3\d{2})[\s-]?(\d{7})\b/g)) {
            const ten = `${m[1]}${m[2]}`;
            if (!allowed.has(ten)) stray.push(`${rel}: ${m[0]}`);
          }
        }
      }
    };
    for (const d of dirs) walk(d);
    assert.deepEqual(stray, [], `numbers not in config/business-facts.js:\n${stray.join("\n")}`);
  });
});
