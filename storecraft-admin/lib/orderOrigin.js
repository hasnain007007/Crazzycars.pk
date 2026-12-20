/**
 * Admin-side helpers to display / filter order origin labels.
 * (Attribution is stamped by the storefront at checkout.)
 */

const AI_LABELS = {
  chatgpt: "Source: Chatgpt.com",
  copilot: "Source: Copilot",
  perplexity: "Source: Perplexity.ai",
  claude: "Source: Claude.ai",
  gemini: "Source: Gemini",
  grok: "Source: Grok",
  meta: "Source: Meta.ai",
  deepseek: "Source: DeepSeek",
  you: "Source: You.com",
  google_extended: "AI: Google-Extended",
  bing: "AI: Bingbot",
  apple: "AI: Applebot",
  amazon: "AI: Amazonbot",
  bytespider: "AI: Bytespider",
  other_ai: "AI: Other",
};

/**
 * A fault in checkout lost the source of website orders between these times; they were all saved
 * as "Direct", which is not true. Say so instead of guessing.
 */
const SOURCE_LOST_FROM = new Date("2026-12-08T18:57:00Z");
const SOURCE_LOST_TO = new Date("2026-12-20T13:30:00Z");
export const SOURCE_NOT_RECORDED = "Not recorded";

function sourceWasLost(order) {
  if (order?.aiAttributedSource) return false;
  const channel = String(order?.attribution?.channel || "");
  if (channel && channel !== "direct") return false;
  if (String(order?.orderSource || "site").toLowerCase() !== "site") return false;
  const at = order?.createdAt ? new Date(order.createdAt) : null;
  return Boolean(at && at >= SOURCE_LOST_FROM && at < SOURCE_LOST_TO);
}

/** How we know the source, in plain words for the order page. */
export function originEvidence(order) {
  const label = orderOriginLabel(order);
  if (label === SOURCE_NOT_RECORDED) {
    return "The website did not save the source of orders from 8 to 20 December. This is fixed for new orders.";
  }
  if (label === "Mobile App") return "Ordered in the CrazzyCars phone app.";
  if (/^Admin:/.test(label)) return "Made by staff in this admin.";
  const a = order?.attribution || {};
  const touch = [a.lastTouch, a.firstTouch].find((t) => t?.label === a.label) || {};
  const host = String(touch.referrerHost || a.referrerHost || "").trim();
  switch (String(touch.detection || "")) {
    case "gclid":
    case "gbraid":
    case "wbraid":
    case "gad_source":
    case "gad_campaignid":
      return "Clicked a Google ad.";
    case "ttclid":
      return "Clicked a TikTok ad.";
    case "sccid":
      return "Clicked a Snapchat ad.";
    case "fbclid":
      return "Opened from a Facebook or Instagram link (a post or an ad).";
    case "utm":
      return "The link they opened was tagged with this source.";
    case "app":
      return "Opened inside this app.";
    case "referrer":
      return host ? `Came from ${host}.` : "Came from a link on this site.";
    default:
      break;
  }
  if (label === "Direct") {
    return "No source was sent. They typed the address, used a saved link, or opened a link from a chat such as WhatsApp.";
  }
  return "";
}

export function orderOriginLabel(order) {
  // Staff-placed channels win over browser cookies (WhatsApp / invoice / manual).
  const src = String(order?.orderSource || "").trim().toLowerCase();
  if (src === "whatsapp") return "WhatsApp";
  if (src === "invoice") return "Admin: Invoice";
  if (src === "manual") return "Admin: Manual";
  if (src === "resend") return "Admin: Resend";
  if (src === "mobile") return "Mobile App";

  if (sourceWasLost(order)) return SOURCE_NOT_RECORDED;

  const label = String(order?.attribution?.label || "").trim();
  if (label) return label;
  const ai = String(order?.aiAttributedSource || "").trim();
  if (ai) return AI_LABELS[ai] || `AI: ${ai}`;
  // Always surface Origin in admin (blank attribution = Direct).
  return "Direct";
}

export function serializeAttribution(attr) {
  if (!attr || typeof attr !== "object") return null;
  const plain = typeof attr.toObject === "function" ? attr.toObject() : { ...attr };
  const mapTouch = (t) => {
    if (!t || typeof t !== "object") return null;
    const p = typeof t.toObject === "function" ? t.toObject() : { ...t };
    return {
      channel: p.channel || "",
      label: p.label || "",
      source: p.source || "",
      medium: p.medium || "",
      campaign: p.campaign || "",
      content: p.content || "",
      term: p.term || "",
      referrerHost: p.referrerHost || "",
      landingPath: p.landingPath || "",
      detectedAt: p.detectedAt || null,
      detection: p.detection || "",
      hasGclid: Boolean(p.hasGclid),
      hasFbclid: Boolean(p.hasFbclid),
    };
  };
  return {
    channel: plain.channel || "",
    label: plain.label || "",
    source: plain.source || "",
    medium: plain.medium || "",
    campaign: plain.campaign || "",
    referrerHost: plain.referrerHost || "",
    landingPath: plain.landingPath || "",
    firstTouch: mapTouch(plain.firstTouch),
    lastTouch: mapTouch(plain.lastTouch),
  };
}

/** Channel filter groups for the orders list. */
export const ORIGIN_FILTER_OPTIONS = [
  { value: "all", label: "All sources" },
  { value: "direct", label: "Direct" },
  { value: "not_recorded", label: "Not recorded (8–20 Dec)" },
  { value: "mobile", label: "Mobile App" },
  { value: "organic", label: "Organic search" },
  { value: "paid", label: "Paid ads" },
  { value: "social", label: "Social" },
  { value: "ai", label: "AI (ChatGPT, etc.)" },
  { value: "referral", label: "Referral" },
  { value: "email", label: "Email / SMS" },
  { value: "campaign", label: "Campaign / UTM" },
];

export function originFilterToMongo(origin) {
  const v = String(origin || "").trim().toLowerCase();
  if (!v || v === "all") return null;
  if (v === "mobile") return { orderSource: "mobile" };
  if (v === "not_recorded") {
    return {
      orderSource: { $in: ["site", "", null] },
      createdAt: { $gte: SOURCE_LOST_FROM, $lt: SOURCE_LOST_TO },
      "attribution.channel": { $in: ["direct", "", null] },
      aiAttributedSource: { $in: ["", null] },
    };
  }
  if (v === "direct") {
    return {
      orderSource: { $ne: "mobile" },
      $nor: [
        {
          orderSource: { $in: ["site", "", null] },
          createdAt: { $gte: SOURCE_LOST_FROM, $lt: SOURCE_LOST_TO },
        },
      ],
      $or: [
        { "attribution.channel": "direct" },
        {
          $and: [
            { $or: [{ attribution: null }, { attribution: { $exists: false } }, { "attribution.channel": "" }] },
            { $or: [{ aiAttributedSource: "" }, { aiAttributedSource: { $exists: false } }] },
          ],
        },
      ],
    };
  }
  if (v === "organic") return { "attribution.channel": { $regex: /^organic_/ } };
  if (v === "paid") return { "attribution.channel": { $regex: /^paid_/ } };
  if (v === "social") return { "attribution.channel": { $regex: /^social_/ } };
  if (v === "ai") {
    return {
      $or: [
        { "attribution.channel": { $regex: /^ai_/ } },
        { aiAttributedSource: { $nin: ["", null] } },
      ],
    };
  }
  if (v === "referral") return { "attribution.channel": "referral" };
  if (v === "email") return { "attribution.channel": { $in: ["email", "sms"] } };
  if (v === "campaign") return { "attribution.channel": "campaign" };
  return { "attribution.channel": v };
}
