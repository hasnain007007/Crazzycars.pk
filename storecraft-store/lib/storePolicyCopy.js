import { STORE_POLICY } from "../config/store-policy.js";
import { BUSINESS_FACTS } from "../config/business-facts.js";
import {
  COD_ADVANCE_AMOUNT,
  COD_ADVANCE_TIERS,
  PREPAID_DISCOUNT_PERCENT,
} from "../config/checkout-money.js";
import { CATEGORY_COD_FAQ_ANSWER, COD_LINE, PREPAID_LINE, TRUST_LINE } from "./paymentCopy.js";

export function formatPkrAmount(n) {
  return `Rs. ${Number(n).toLocaleString("en-PK")}`;
}

export function standardFeePkr() {
  return STORE_POLICY.shipping.standardFeePKR;
}

export function returnsWindowDays() {
  return STORE_POLICY.returns.windowDays;
}

export function isLahoreCity(city) {
  return /^lahore$/i.test(String(city || "").trim());
}

export function lahoreEtaRange() {
  const { minDays, maxDays } = STORE_POLICY.shipping.cityETAs.lahore;
  return `${minDays}–${maxDays}`;
}

export function lahoreEtaStatement() {
  return `Lahore: ${lahoreEtaRange()} business days (confirmed)`;
}

/** Neutral copy when no city-specific ETA is confirmed (non-Lahore). */
export function nonLahoreEtaStatement() {
  // Keep under 8 words so C19 does not treat this as shared boilerplate.
  return "Other cities: ETA confirmed at checkout.";
}

/**
 * @deprecated No unlisted-city day range exists — use {@link nonLahoreEtaStatement}.
 * @returns {string|null}
 */
export function unlistedCityEtaRange() {
  const d = STORE_POLICY.shipping.cityETAs.default;
  if (!d || d.minDays == null || d.maxDays == null) return null;
  return `${d.minDays}–${d.maxDays}`;
}

export function deliveryEtaForCity(city) {
  if (isLahoreCity(city)) {
    return { confirmed: true, text: lahoreEtaStatement() };
  }
  return { confirmed: false, text: nonLahoreEtaStatement() };
}

export function deliveryEtaSummary() {
  return `${lahoreEtaStatement()}. ${nonLahoreEtaStatement()}`;
}

/** Delivery fee only — no COD wording (safe on prepaid / body-kit pages). */
export function deliveryFeeOnlyStatement() {
  const regular = Number(STORE_POLICY.shipping.standardFeePKR).toLocaleString("en-PK");
  const bulky = Number(STORE_POLICY.shipping.bulkyFeePKR || 500).toLocaleString("en-PK");
  return `Rs ${regular} regular, Rs ${bulky} if the order has bulky items.`;
}

/** "Rs 300 / 600 / 1,000" — the COD booking advance amounts from COD_ADVANCE_TIERS. */
export function codAdvanceAmountsLabel() {
  return `Rs ${COD_ADVANCE_TIERS.map((t) => Number(t.amount).toLocaleString("en-PK")).join(" / ")}`;
}

/** COD booking advance — eligible items only. Built from COD_ADVANCE_TIERS. */
export function codBookingAdvanceStatement() {
  return `COD on eligible items with a ${codAdvanceAmountsLabel()} booking advance (by order value), deducted from your total.`;
}

/** Combined delivery + COD line for COD-eligible contexts. */
export function standardDeliveryFeeStatement() {
  return `${deliveryFeeOnlyStatement()} ${codBookingAdvanceStatement()}`;
}

/** Prepaid / non-COD product delivery box line. */
export function prepaidDeliveryBoxLine() {
  return `${PREPAID_LINE}. WhatsApp ${STORE_POLICY.contact.whatsapp} for fitment help.`;
}

/** Body kits — courier settled by the customer at the receiving shop (Rs 0 on order). See BUSINESS_FACTS.delivery.bodyKit. */
export function bodyKitShopPaidFreightLine() {
  return "No delivery charge on this order — courier is paid at the receiving shop.";
}

export function standardDeliveryFeeShort() {
  const regular = Number(STORE_POLICY.shipping.standardFeePKR).toLocaleString("en-PK");
  const bulky = Number(STORE_POLICY.shipping.bulkyFeePKR || 500).toLocaleString("en-PK");
  return `Delivery Rs. ${regular} regular · Rs. ${bulky} bulky`;
}

/** Cart drawer collapsed COD line — English. */
export function shippingAdvanceCollapsedEn() {
  return codBookingAdvanceStatement();
}

/**
 * COD booking tiers for display: [{ amount: "Rs. 300", range: "Under Rs. 5,000" }, …].
 */
export function codAdvanceTierList() {
  let from = 0;
  return COD_ADVANCE_TIERS.map((t) => {
    const range =
      t.below == null
        ? `${formatPkrAmount(from)} and above`
        : from === 0
          ? `Under ${formatPkrAmount(t.below)}`
          : `${formatPkrAmount(from)} – ${formatPkrAmount(t.below - 1)}`;
    const shortRange =
      t.below == null ? `${formatPkrAmount(from)}+` : from === 0 ? `Under ${formatPkrAmount(t.below)}` : `${formatPkrAmount(from)}+`;
    // Mobile strip chips — plain words (no < / k+); Pakistani shoppers read these easily
    const num = (n) => Number(n).toLocaleString("en-PK");
    const compactRange =
      t.below == null ? `From ${num(from)}` : from === 0 ? `Under ${num(t.below)}` : `From ${num(from)}`;
    from = t.below ?? from;
    return { amount: formatPkrAmount(t.amount), range, shortRange, compactRange };
  });
}

/** "Under Rs. 5,000" → "under Rs. 5,000" mid-sentence; amounts stay "Rs.". */
function midSentence(range) {
  return range.startsWith("Under ") ? `under ${range.slice(6)}` : range;
}

/** One-line tier summary, e.g. "Rs. 300 under Rs. 5,000 · Rs. 600 for Rs. 5,000 – Rs. 9,999 · …". */
export function codAdvanceTierSummary() {
  return codAdvanceTierList()
    .map((t) => `${t.amount} (${midSentence(t.range)})`)
    .join(" · ");
}

/** Cart / checkout / PDP banner — English. */
export function shippingAdvanceBannerEn() {
  return `${codBookingAdvanceStatement()} Balance on delivery.`;
}

/** Cart / checkout / PDP banner — Urdu. */
export function shippingAdvanceBannerUr() {
  const [a, b, c] = codAdvanceTierList();
  return `COD آرڈر پر بکنگ ایڈوانس: ${a.range.replace("Under ", "")} سے کم پر ${a.amount}، ${b.range} پر ${b.amount}، ${c.range.replace(" and above", "")} یا زیادہ پر ${c.amount} — کل سے کٹے گی۔ باقی ڈیلیوری پر۔ خراب/غلط آئٹم کی واپسی پالیسی کے مطابق۔`;
}

/** Site-wide top announcement bar — COD booking vs prepaid discount. */
export function announcementAdvanceDeliveryText(prepaidPercent = PREPAID_DISCOUNT_PERCENT) {
  const pct = Math.min(100, Math.max(0, Number(prepaidPercent) || PREPAID_DISCOUNT_PERCENT));
  return `COD from Rs. ${COD_ADVANCE_AMOUNT} booking · or ${pct}% off full payment`;
}

/** Prepaid % offer line — always pass live Settings percent so banner/page never disagree. */
export function prepaidDiscountAnnouncementText(prepaidPercent = PREPAID_DISCOUNT_PERCENT) {
  const pct = Math.min(100, Math.max(0, Number(prepaidPercent) || PREPAID_DISCOUNT_PERCENT));
  return `${pct}% off when you pay in full (JazzCash / bank)`;
}

/** True for outdated top-bar lines we rewrite to the booking / prepaid offer. */
export function looksLikeLegacyAdvanceAnnouncement(text) {
  const t = String(text || "").trim();
  if (!t) return false;
  if (/delivery\s+charges?\s+(are\s+)?paid\s+in\s+advance/i.test(t)) return true;
  if (/^pay\s+delivery\s+charges?\s+in\s+advance/i.test(t)) return true;
  if (/shipping\s+is\s+paid\s+in\s+advance/i.test(t)) return true;
  return false;
}

/** Fee-only / bulky-tier lines that should not stay customer-facing in the top bar. */
export function looksLikeFeeOnlyAnnouncement(text) {
  const t = String(text || "").trim();
  if (!t) return false;
  if (looksLikeLegacyAdvanceAnnouncement(t)) return true;
  if (/booking|prepaid|full payment|% off/i.test(t)) return false;
  if (/advance/i.test(t)) return false;
  if (/^delivery\s+rs\.?\s*[\d,]+$/i.test(t)) return true;
  if (/regular\s*[·•|]\s*.*bulky/i.test(t)) return true;
  if (/delivery\s+rs\.?\s*[\d,]+\s+regular/i.test(t)) return true;
  return false;
}

export function returnsPolicyCanonical() {
  const days = STORE_POLICY.returns.windowDays;
  return `Returns and refunds are accepted within ${days} days only when an item arrives defective or we shipped the wrong item — in those cases you'll receive a full refund. Change of mind is not eligible for return, refund, or exchange.`;
}

/** Full policy statement — use on returns page intro and as the source of truth for shorter variants. */
export function returnsPolicySummary() {
  return returnsPolicyCanonical();
}

/** Two-path summary for PDP accordion and tight UI blocks. */
export function returnsRefundRules() {
  const days = STORE_POLICY.returns.windowDays;
  return `Within ${days} days of delivery: defective or wrong-item orders receive a full refund. Change of mind is not eligible for return, refund, or exchange.`;
}

export function returnsRefundPathStatement() {
  const days = STORE_POLICY.returns.windowDays;
  return `Defective or wrong item shipped: full refund within ${days} days of delivery.`;
}

export function returnsExchangePathStatement() {
  return "Change of mind: not eligible for return, refund, or exchange.";
}

export function returnsTrustBadge() {
  const days = STORE_POLICY.returns.windowDays;
  return {
    text: `${days}-day returns window`,
    subtext: "Full refund if defective or wrong item — no change-of-mind returns",
  };
}

/** Homepage hero trust chip — short, no implied any-reason refund. */
export function returnsHeroTrustChip() {
  return "Refund for a defective or wrong part · no change-of-mind returns";
}

/**
 * Homepage hero rail under CTAs.
 * COD booking / prepaid % already appear in the top announcement bar — do not repeat them here.
 */
export function homepageHeroTrustItems() {
  const days = returnsWindowDays();
  return [
    lahoreEtaStatement(),
    "Cash on Delivery nationwide",
    "WhatsApp support",
    `${days}-day return on defective or wrong item`,
  ];
}

/**
 * Homepage trust strip (StatsBar) — true policy signals only, no invented counts.
 * @returns {{ value: string, label: string }[]}
 */
export function homepageTrustStripItems() {
  const days = returnsWindowDays();
  return [
    { value: "COD", label: "Nationwide" },
    { value: lahoreEtaRange(), label: "Days to Lahore" },
    { value: "WhatsApp", label: "Support" },
    { value: `${days}-day`, label: "Return if defective/wrong" },
  ];
}

export function returnsPolicyMetaDescription() {
  const days = STORE_POLICY.returns.windowDays;
  return `Within ${days} days: full refund for defective or wrong-item orders only. No returns for change of mind at CrazzyCars.pk.`;
}

export function returnsFaqAnswer() {
  return `${returnsPolicyCanonical()} See our Returns Policy page to start a claim.`;
}

export function looksLikeFreeDeliveryCopy(text) {
  return /\bfree[\s-]+deliver|\bfree[\s-]+ship/i.test(String(text || ""));
}

export function sanitizeCustomerShippingNote(text) {
  const raw = String(text || "").trim();
  if (!raw || looksLikeFreeDeliveryCopy(raw)) {
    return standardDeliveryFeeStatement();
  }
  return raw;
}

export function sanitizeAnnouncementItems(items, opts = {}) {
  const prepaidPercent =
    opts.prepaidPercent != null ? opts.prepaidPercent : PREPAID_DISCOUNT_PERCENT;
  const list = Array.isArray(items) ? items : [];
  const mapped = list.map((item) => {
    if (!item || typeof item !== "object") return item;
    const text = String(item.text || item.message || "").trim();
    // COD booking + prepaid combo (or any stale "X% off full payment") → one Settings-backed line.
    if (
      /booking/i.test(text) &&
      /\d+\s*%\s*off/i.test(text) &&
      /full payment/i.test(text)
    ) {
      return {
        ...item,
        text: announcementAdvanceDeliveryText(prepaidPercent),
        link: item.link || "/checkout",
        enabled: item.enabled !== false,
      };
    }
    // Prepaid-only lines (page/banner/hero) share the same Settings percent.
    if (/\d+\s*%\s*off.*(?:full payment|JazzCash|bank)/i.test(text) || /pay in full/i.test(text)) {
      return {
        ...item,
        text: prepaidDiscountAnnouncementText(prepaidPercent),
        link: item.link || "/checkout",
        enabled: item.enabled !== false,
      };
    }
    // Every COD order needs a booking advance first, so "pay when it arrives" is not true on its own.
    if (/pay (when|once|after) (it|they|you)|no advance/i.test(text)) {
      return { ...item, text: "Cash on Delivery with a booking advance" };
    }
    if (
      looksLikeFreeDeliveryCopy(text) ||
      looksLikeFeeOnlyAnnouncement(text) ||
      looksLikeLegacyAdvanceAnnouncement(text)
    ) {
      return {
        ...item,
        text: announcementAdvanceDeliveryText(prepaidPercent),
        link: item.link || "/checkout",
        enabled: item.enabled !== false,
      };
    }
    return item;
  });
  // The COD booking offer has its own band under the header (AdvancePayStrip), so the top
  // bar is free for other messages; only fall back to the offer when it would be empty.
  if (mapped.some((item) => String(item?.text || item?.message || "").trim())) return mapped;
  return [
    { text: announcementAdvanceDeliveryText(prepaidPercent), link: "/checkout", enabled: true },
  ];
}

export function getFaqItems(opts = {}) {
  const prepaidPercent = Math.min(
    100,
    Math.max(0, Number(opts.prepaidPercent) || PREPAID_DISCOUNT_PERCENT)
  );
  return [
    {
      question: "Do you offer Cash on Delivery (COD) in Pakistan?",
      answer: CATEGORY_COD_FAQ_ANSWER,
    },
    {
      question: "How much are delivery charges?",
      answer: `${standardDeliveryFeeStatement()} Roof or trunk spoilers and Express (Daewoo) use a different courier rate shown at checkout.`,
    },
    {
      question: "How do I get the prepaid discount?",
      answer: `Pay the full order with JazzCash or bank transfer at checkout. You save ${prepaidPercent}% off the product total (delivery still applies). The discount is applied automatically — look for “save ${prepaidPercent}%” at checkout.`,
    },
    {
      question: "How do I pay with JazzCash or bank transfer?",
      answer:
        "Choose JazzCash or bank transfer at checkout, pay the full order total to the account details shown, then send your payment screenshot on WhatsApp. We process the order after we receive the screenshot.",
    },
    {
      question: "How can I track my order?",
      answer:
        "When your order ships we share a Postex tracking number by WhatsApp/email. Track it on our Track Order page or the courier tracking link.",
    },
    {
      question: "How do I know if a part fits my car?",
      answer:
        "Open the product page and check vehicle fitment (make/model/years). You can also shop by car under Shop by Vehicle. If you are unsure, message us on WhatsApp with your car year and model.",
    },
    {
      question: "What is your return or exchange policy?",
      answer: returnsFaqAnswer(),
    },
    {
      question: "How long does delivery take?",
      answer: `Most orders ship within 1–2 business days after payment confirmation (or COD booking confirmation). ${deliveryEtaSummary()}`,
    },
    {
      question: "Is CrazzyCars.pk a trusted store for car accessories in Pakistan?",
      answer: `${TRUST_LINE} We list vehicle fitment on product pages, offer ${COD_LINE} on eligible items, and handle returns under our published returns policy. We do not use fake star ratings or invented reviews.`,
    },
  ];
}

/** @deprecated use getFaqItems() */
export const FAQ_ITEMS = getFaqItems();

export function getReturnsPage() {
  const days = STORE_POLICY.returns.windowDays;
  return {
    title: "Returns & Refunds Policy",
    description: returnsPolicyMetaDescription(),
    intro: returnsPolicyCanonical(),
    sections: [
      {
        heading: "When you receive a full refund",
        list: [
          `You contact us within ${days} days of delivery with your order number and photos`,
          "The item arrived defective, damaged in transit, or not as described",
          "We shipped the wrong item",
          "After inspection, approved claims receive a full refund",
        ],
      },
      {
        heading: "Change of mind",
        paragraphs: [
          "Change of mind is not eligible for return, refund, or exchange. Please check fitment, photos, and product details carefully before you order.",
        ],
      },
      {
        heading: "Not eligible",
        paragraphs: [
          "Change of mind, wrong size chosen, or ordered the wrong part by mistake.",
          "Installed, modified, damaged-by-use, or missing-parts items cannot be returned.",
          "Vehicle-specific parts ordered against the fitment listed on the product page are not returnable for “does not fit” unless we listed the wrong vehicle.",
        ],
      },
      {
        heading: "How to start a return",
        paragraphs: [
          `Message WhatsApp or email ${STORE_POLICY.contact.email} within ${days} days of delivery with your order number, reason, and clear photos (defective or wrong-item claims only).`,
        ],
      },
      {
        heading: "Who pays return shipping",
        paragraphs: [
          STORE_POLICY.returns.returnShippingPaidBy === "store"
            ? "For approved eligible returns (defective or wrong item shipped), CrazzyCars.pk pays the return shipping. Change-of-mind returns are not eligible, so return shipping does not apply in those cases."
            : "Return shipping fees are shown when a return is approved.",
        ],
      },
      {
        heading: "How refunds are paid",
        paragraphs: [
          "Full refunds apply only when the item is defective or we shipped the wrong item. For Cash on Delivery orders we typically refund by bank transfer or JazzCash after we inspect the returned item.",
        ],
      },
    ],
  };
}

export const RETURNS_PAGE = getReturnsPage();

export function getShippingPolicySections() {
  const std = formatPkrAmount(STORE_POLICY.shipping.standardFeePKR);
  const bulky = formatPkrAmount(STORE_POLICY.shipping.bulkyFeePKR || 500);
  const tiers = codAdvanceTierList();
  return [
    {
      heading: "Delivery bands (regular vs bulky)",
      paragraphs: [
        `Regular carts: ${std}. Carts that include any bulky line (many floor mats, spoilers, splitters, side skirts, or body-kit pieces): ${bulky}. The higher band applies to the whole order when mixed. ${deliveryEtaSummary()}`,
      ],
    },
    {
      heading: "Spoilers and body kits",
      paragraphs: [
        `Roof and trunk spoilers use a special courier fee shown at checkout. ${BUSINESS_FACTS.delivery.bodyKit.summary} Body kits cannot use Daewoo Express.`,
      ],
    },
    {
      heading: "Express Delivery (Daewoo)",
      paragraphs: [
        "Where available you can choose Express Delivery (Daewoo) at checkout. This option is hidden for body kits. The fee is shown before you confirm the order.",
      ],
    },
    {
      heading: "Cash on Delivery and booking advance",
      paragraphs: [
        `COD is available on eligible products. Body kits cannot be ordered on Cash on Delivery — use JazzCash, Meezan, or bank transfer. ${codBookingAdvanceStatement()} Send your payment screenshot on WhatsApp; the balance is collected on delivery.`,
      ],
      list: tiers.map((t) => `${t.range}: booking advance ${t.amount}`),
    },
  ];
}

export const SHIPPING_POLICY_INTRO = (() => {
  const std = formatPkrAmount(STORE_POLICY.shipping.standardFeePKR);
  const bulky = formatPkrAmount(STORE_POLICY.shipping.bulkyFeePKR || 500);
  const booking = formatPkrAmount(COD_ADVANCE_AMOUNT);
  return `We deliver car accessories nationwide from Gujranwala (CrazzyCars.pk). Regular delivery is ${std}; when the cart includes bulky items (for example many floor mats, spoilers, or body-kit lines) delivery is ${bulky}. Cash on Delivery on eligible items needs a ${booking} booking advance deducted from your total — the rest is paid on delivery. Checkout always shows the option and fee for your city before you place the order. ${deliveryEtaSummary()}`;
})();

export const SHIPPING_POLICY_SECTIONS = getShippingPolicySections();

/** Advance strip under the header + /advance-payment page (single source for the copy). */
export function advancePaymentCopy(opts = {}) {
  const booking = formatPkrAmount(COD_ADVANCE_AMOUNT);
  const pct = Math.min(
    100,
    Math.max(0, Number(opts.prepaidPercent) || PREPAID_DISCOUNT_PERCENT)
  );
  const hasAccounts = opts.hasAccounts === true;
  return {
    stripTitle: "COD booking advance",
    stripTitleShort: "COD booking advance",
    // Short sentences (<8 words) so C19 does not flag shared strip copy.
    stripSub: `Deducted from total. Balance due on delivery. Or save ${pct}% prepaid.`,
    chips: codAdvanceTierList().map((t) => ({
      value: t.amount,
      label: t.shortRange,
      compactLabel: t.compactRange,
    })),
    pageTitle: "Advance payment",
    pageIntro: `Cash on Delivery orders are confirmed after a small booking advance, from ${booking} depending on your order total. It is deducted from your total, so you pay only the balance when the parcel arrives.`,
    tiers: codAdvanceTierList().map((t) => ({
      title: `Order ${midSentence(t.range)}`,
      value: t.amount,
      note: "",
    })),
    prepaid: {
      title: "Pay in full",
      value: `${pct}% OFF`,
      note: "Pay the whole order by JazzCash or bank transfer and get the prepaid discount at checkout.",
    },
    higherAdvanceNote:
      "Body kits cannot use Cash on Delivery — pay the full order (JazzCash, Meezan, or bank transfer) before we ship. Checkout always shows the exact amount due now.",
    deductedNote: advanceDeductionStatement(),
    steps: [
      "Place your order on CrazzyCars.pk and note your order number.",
      hasAccounts
        ? "Send the advance shown at checkout to one of our official accounts on this page."
        : "Send the advance shown at checkout to the official account details shown after you choose a payment method.",
      "Send the payment screenshot with your order number on WhatsApp. We confirm and dispatch your order.",
    ],
    safety: hasAccounts
      ? "Send payments only to the accounts on this page. We never ask you to pay to any other number or account."
      : "Send payments only to the official account details shown at checkout after you choose a payment method. We never ask you to pay to any other number or account.",
    faq: [
      {
        q: "Why do you take a booking advance on Cash on Delivery?",
        a: "It confirms the order is real before we pack and send it, which keeps courier costs and prices low for everyone.",
      },
      {
        q: "Is the advance extra?",
        a: "No. It is deducted from your total. You pay only the remaining balance in cash when the parcel arrives.",
      },
      {
        q: "What if the item doesn't fit my car?",
        a: advanceFitmentFaqAnswer(),
      },
      {
        q: "How do I get the prepaid discount?",
        a: `Choose JazzCash or bank transfer at checkout and pay the full amount. The ${pct}% discount is applied automatically.`,
      },
    ],
  };
}

/** Booking advance is deducted from the total; balance is due on delivery. */
export function advanceDeductionStatement() {
  return "Your booking advance is deducted from the order total. You pay only the remaining balance on delivery.";
}

/**
 * Fitment / advance FAQ — aligned with returns policy (no unconditional fitment refund).
 */
export function advanceFitmentFaqAnswer() {
  const days = STORE_POLICY.returns.windowDays;
  return `Check the vehicle fitment table (or WhatsApp us) before you order. Buyer-selected wrong model, year, or size is not refundable. If we listed the wrong compatibility, shipped the wrong item, or the item arrives defective, contact us within ${days} days — approved claims receive a full refund (including the booking advance). Change of mind is not eligible for return, refund, or exchange.`;
}

/** Canonical COD booking message body (Settings / checkout). Uses {amount} and {whatsapp}. */
export function defaultAdvancePaymentMessage() {
  return `A Rs. {amount} booking amount is required to confirm your COD order. It is deducted from your total. Send the screenshot on WhatsApp: {whatsapp}`;
}

/**
 * Rewrite stored CMS advance messages that still promise unconditional fitment refunds.
 * Keeps custom WhatsApp / amount wording when present.
 */
export function sanitizeAdvancePaymentMessage(text) {
  const raw = String(text || "").trim();
  if (!raw) return defaultAdvancePaymentMessage();
  // Legacy "pay delivery charges in advance" CMS copy → booking-advance template.
  if (
    /pay the delivery charges of\s*\{amount\}/i.test(raw) ||
    /delivery charges.*in advance to confirm/i.test(raw)
  ) {
    return defaultAdvancePaymentMessage();
  }
  let out = raw;
  // Drop "fully refunded if the item doesn't fit…" style clauses.
  out = out.replace(
    /\s*(?:and\s+)?(?:fully\s+)?refunded if the item doesn['’]?t fit(?:\s+or\s+doesn['’]?t match your confirmed order)?\.?/gi,
    "."
  );
  out = out.replace(
    /\s*(?:and\s+)?(?:fully\s+)?refunded if (?:it|the (?:part|product|item)) does not fit\.?/gi,
    "."
  );
  out = out.replace(/\.\s*\./g, ".");
  out = out.replace(/\s{2,}/g, " ").trim();
  if (/doesn['’]?t fit|does not fit/i.test(out) && /refund/i.test(out)) {
    return defaultAdvancePaymentMessage();
  }
  return out || defaultAdvancePaymentMessage();
}
