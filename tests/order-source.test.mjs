import assert from "node:assert/strict";
import { describe, it } from "node:test";

await import("./alias-loader.mjs");
const A = await import("../storecraft-store/lib/orderAttribution.js");
const { readRequestCookie } = await import("../storecraft-store/lib/requestCookies.js");
const { orderOriginLabel, originEvidence } = await import("../storecraft-admin/lib/orderOrigin.js");
const { customerActionRule, statusAfterConfirm } = await import("../storecraft-admin/lib/waActionRules.js");

const CHROME = "Mozilla/5.0 (Linux; Android 13) Chrome/130.0 Mobile Safari/537.36";

/** A browser that keeps cookies, so ad links can be followed through their clean-up redirect. */
function browser(userAgent = CHROME) {
  const jar = new Map();
  return {
    visit(path, referer = "") {
      const nextUrl = new URL(path, "https://crazzycars.pk");
      const request = {
        nextUrl,
        headers: new Headers({ "user-agent": userAgent, referer }),
        cookies: { get: (n) => (jar.has(n) ? { value: jar.get(n) } : undefined) },
      };
      A.applyOrderAttributionCookies(request, { cookies: { set: (n, v) => jar.set(n, v) } });
      return this;
    },
    /** The plain Request that checkout really works with. */
    order() {
      const cookie = [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");
      return A.readOrderAttributionFromRequest(
        new Request("https://crazzycars.pk/api/checkout", { method: "POST", headers: { cookie } })
      );
    },
  };
}

describe("order source", () => {
  it("survives the plain Request that checkout uses", () => {
    const request = new Request("https://crazzycars.pk/", { headers: { cookie: "a=1; cc_x=ab%3D; b=2" } });
    assert.equal(readRequestCookie(request, "cc_x"), "ab=");
    assert.equal(readRequestCookie(request, "nope"), undefined);
    assert.equal(browser().visit("/shop", "https://www.google.com/").order().label, "Organic: Google");
  });

  it("keeps an ad click an ad after the address is cleaned", () => {
    const google = "https://www.google.com/";
    for (const q of ["gclid=1", "gbraid=1", "gad_source=1&gad_campaignid=2"]) {
      const b = browser().visit(`/x?${q}`, google).visit("/x", google);
      assert.equal(b.order().label, "Paid: Google Ads", q);
    }
    const meta = browser()
      .visit("/x?utm_source=fb&utm_medium=paid&utm_campaign=kits&fbclid=1", "http://m.facebook.com/")
      .visit("/x", "http://m.facebook.com/");
    assert.equal(meta.order().label, "Paid: Meta");
    assert.equal(meta.order().campaign, "kits");
  });

  it("names the place for every common way in", () => {
    const cases = [
      ["/x", "https://www.google.com.pk/", CHROME, "Organic: Google"],
      ["/x", "https://www.google.ae/", CHROME, "Organic: Google"],
      ["/x?fbclid=1", "http://m.facebook.com/", CHROME, "Social: Facebook"],
      ["/x?fbclid=1", "https://l.instagram.com/", CHROME, "Social: Instagram"],
      ["/x?fbclid=1", "", CHROME, "Social: Facebook / Instagram"],
      ["/x", "", `${CHROME} [FB_IAB/FB4A;FBAV/440.0;]`, "Social: Facebook"],
      ["/x", "", `${CHROME} Instagram 300.0 Android`, "Social: Instagram"],
      ["/x", "", `${CHROME} musical_ly_2023 BytedanceWebview/1`, "Social: TikTok"],
      ["/x?ttclid=1", "", CHROME, "Paid: TikTok"],
      ["/x?utm_source=whatsapp&utm_medium=social", "", CHROME, "WhatsApp"],
      ["/x", "https://chatgpt.com/", CHROME, "Source: Chatgpt.com"],
      ["/x", "https://www.pakwheels.com/forum", CHROME, "Source: pakwheels.com"],
      ["/x", "", CHROME, "Direct"],
      ["/x", "https://adsmanager.facebook.com/", CHROME, "Direct"],
    ];
    for (const [path, ref, ua, label] of cases) {
      assert.equal(browser(ua).visit(path, ref).order().label, label, `${path} ${ref} ${ua}`);
    }
  });

  it("clicks inside the shop do not change the source", () => {
    const b = browser(`${CHROME} Instagram 300.0`).visit("/x", "https://www.google.com/").visit("/cart", "https://crazzycars.pk/x");
    assert.equal(b.order().label, "Organic: Google");
  });

  it("a later visit from somewhere else becomes the source, the first stays on record", () => {
    const b = browser().visit("/x", "https://www.google.com/").visit("/y", "https://l.instagram.com/");
    assert.equal(b.order().label, "Social: Instagram");
    assert.equal(b.order().firstTouch.label, "Organic: Google");
  });

  it("orders from the faulty days say Not recorded, not Direct", () => {
    const direct = { orderSource: "site", attribution: { channel: "direct", label: "Direct" } };
    assert.equal(orderOriginLabel({ ...direct, createdAt: "2026-12-15T10:00:00Z" }), "Not recorded");
    assert.equal(orderOriginLabel({ ...direct, createdAt: "2026-12-25T10:00:00Z" }), "Direct");
    assert.equal(orderOriginLabel({ ...direct, orderSource: "mobile", createdAt: "2026-12-15T10:00:00Z" }), "Mobile App");
    assert.match(originEvidence({ ...direct, createdAt: "2026-12-25T10:00:00Z" }), /No source was sent/);
  });
});

describe("customer Yes / No link", () => {
  it("never moves an order backwards or cancels a parcel on its way", () => {
    assert.equal(customerActionRule({ orderStatus: "pending" }, "confirm").result, "apply");
    assert.equal(customerActionRule({ orderStatus: "confirmed" }, "confirm").result, "apply");
    assert.equal(customerActionRule({ orderStatus: "confirmed", codConfirmed: true }, "confirm").result, "already");
    assert.equal(customerActionRule({ orderStatus: "cancelled" }, "confirm").result, "blocked");
    assert.equal(customerActionRule({ orderStatus: "confirmed" }, "cancel").result, "apply");
    assert.equal(customerActionRule({ orderStatus: "shipped" }, "cancel").result, "blocked");
    assert.equal(customerActionRule({ orderStatus: "cancelled" }, "cancel").result, "already");
    assert.equal(statusAfterConfirm({ orderStatus: "pending" }), "confirmed");
    assert.equal(statusAfterConfirm({ orderStatus: "packed" }), "packed");
  });
});
