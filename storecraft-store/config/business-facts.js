/**
 * ONE source of truth for public business facts (SEO audit 10 Dec 2026).
 *
 * Every public output reads from here: Organization + Product JSON-LD, the
 * merchant feed, /.well-known/ai.json, /llms.txt (and llms-full.txt, which
 * embeds it), the footer, the contact page and the shipping page.
 * `tests/business-facts-consistency.test.mjs` fails if any of them disagree.
 *
 * Raw values still live in `store-nap.js` (Google Business Profile NAP) and
 * `store-policy.js` (WhatsApp, email, delivery fees). Do not read those files
 * directly for phone / email / hours / delivery in new public output — use
 * BUSINESS_FACTS so the outputs cannot drift again.
 */
import { STORE_NAP } from "./store-nap.js";
import { STORE_CONTACT, STORE_POLICY } from "./store-policy.js";

/** "+923284010007" → "0328 4010007" */
function localDisplay(e164) {
  const digits = String(e164 || "").replace(/\D/g, "");
  const local = digits.startsWith("92") ? `0${digits.slice(2)}` : digits;
  return local.length === 11 ? `${local.slice(0, 4)} ${local.slice(4)}` : local;
}

const whatsappE164 = STORE_CONTACT.phoneE164;

export const BUSINESS_FACTS = Object.freeze({
  name: STORE_NAP.businessName,

  /** schema.org `telephone` everywhere = the shop / Google Business Profile line (E.164). */
  telephone: STORE_NAP.shopPhoneE164,
  telephoneDisplay: STORE_NAP.shopPhoneDisplay,
  telephoneLocal: STORE_NAP.shopPhoneLocal,

  /** WhatsApp ordering line — a separate ContactPoint, never `telephone`. */
  whatsapp: Object.freeze({
    e164: whatsappE164,
    local: STORE_CONTACT.whatsapp,
    display: localDisplay(whatsappE164),
    waMe: `https://wa.me/${whatsappE164.replace(/\D/g, "")}`,
  }),

  /** The one public email. Old addresses (support@…) are mapped to this. */
  email: STORE_CONTACT.email,

  hours: Object.freeze({
    /**
     * AWAITING OWNER (asked 11 Dec 2026): real walk-in shop hours.
     * Until the owner answers, this keeps the current published value
     * ("Open 24 hours, 7 days"). When answered: set the real days/times in
     * STORE_NAP.openingHoursSpec + hoursDisplay and flip `confirmedByOwner`.
     */
    confirmedByOwner: false,
    walkIn: STORE_NAP.openingHoursSpec,
    walkInDisplay: STORE_NAP.hoursDisplay,
    /** Shown as plain text next to the walk-in hours. */
    whatsappOrders: "WhatsApp orders 24/7",
  }),

  delivery: Object.freeze({
    /** No order-value waiver exists — there is no free delivery. */
    freeDelivery: STORE_POLICY.shipping.freeDeliveryExists === true,
    standardFeePKR: Number(STORE_POLICY.shipping.standardFeePKR),
    bulkyFeePKR: Number(STORE_POLICY.shipping.bulkyFeePKR),
    bodyKit: Object.freeze({
      /** Checkout charges Rs 0 for body-kit-only carts (lib/freeDelivery.js applyShippingRules). */
      chargedAtCheckoutPKR: 0,
      /** …because the customer pays the courier/cargo freight when collecting at the receiving shop. */
      freightPaidOnCollection: STORE_POLICY.shipping.bodyKitShopPaidFreight === true,
      summary:
        "Body kits: no delivery charge at checkout. The customer pays the courier's freight when collecting the parcel at the courier's receiving shop, so delivery is not free.",
      /**
       * AWAITING OWNER (asked 11 Dec 2026): what Google data (Product JSON-LD
       * shippingDetails + merchant feed g:shipping) says for body kits.
       *  - "zero": Rs 0 (current behaviour — reads as FREE delivery to Google)
       *  - "omit": leave the shipping rate out for body kits (recommended,
       *    because the customer does pay freight, just not to us)
       */
      googleShippingRate: "zero",
    }),
  }),
});

/**
 * Shipping rate to publish in Google-facing data for one product.
 * Returns null when the rate should be left out (body kits under "omit").
 * @param {number} checkoutFeePkr fee from lib/shippingFee.js getShippingRate
 * @param {boolean} isShopPaidFreight lib/bulkyShipping.js productIsShopPaidFreight
 * @returns {number|null}
 */
export function publicShippingRatePkr(checkoutFeePkr, isShopPaidFreight) {
  if (isShopPaidFreight && BUSINESS_FACTS.delivery.bodyKit.googleShippingRate === "omit") {
    return null;
  }
  return Number(checkoutFeePkr);
}

/** One line used by llms.txt, ai.json and the contact page. */
export function hoursLine() {
  const h = BUSINESS_FACTS.hours;
  return h.walkInDisplay === "Open 24 hours, 7 days"
    ? h.walkInDisplay
    : `${h.walkInDisplay} (walk-in) · ${h.whatsappOrders}`;
}
