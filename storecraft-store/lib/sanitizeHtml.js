/**
 * Sanitize product/category HTML from our DB (Shopify-migrated).
 * Allows only safe structural tags — strips scripts, styles, event handlers.
 */
import sanitizeHtml from "sanitize-html";
import { scrubPolicyConflictHtml } from "./scrubPolicyConflictCopy.js";
import { transformContentLink } from "./contentLinks.mjs";

const ALLOWED_TAGS = [
  "h1",
  "h2",
  "h3",
  "p",
  "ul",
  "ol",
  "li",
  "strong",
  "em",
  "b",
  "i",
  "br",
  "hr",
  "a",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
];

const ALLOWED_ATTR = {
  a: ["href", "name", "target", "rel"],
  th: ["scope", "colspan", "rowspan"],
  td: ["colspan", "rowspan"],
};

/**
 * Some imported descriptions were stored as escaped HTML (`&lt;p&gt;…`).
 * Decode until real tags appear (max 3 passes for double-encoding).
 */
export function decodeHtmlEntities(input) {
  let s = String(input || "");
  for (let i = 0; i < 3; i++) {
    if (!/&(?:amp|lt|gt|quot|nbsp|#0*3[468]|#0*39|#x27);/i.test(s)) break;
    s = s
      .replace(/&amp;/gi, "&")
      .replace(/&#0*38;/g, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&#0*60;/g, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&#0*62;/g, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0*34;/g, '"')
      .replace(/&#0*39;/g, "'")
      .replace(/&#x27;/gi, "'")
      .replace(/&nbsp;/gi, " ");
  }
  return s;
}

/**
 * Normalize imported / double-escaped descriptions before sanitize-html.
 * - Decode entities (incl. &amp;lt;h1&amp;gt;)
 * - Strip literal Markdown **
 * - Unwrap a lone outer <ul><li>…</li></ul> when the inner text is still escaped tags
 *   (common import bug: whole HTML dump treated as one bullet)
 */
export function normalizeProductHtmlInput(dirty) {
  let s = decodeHtmlEntities(String(dirty || "").trim());
  if (!s) return "";
  s = s.replace(/\*\*/g, "");

  // Single-bullet wrapper around escaped HTML → unwrap
  const wrapped = s.match(/^\s*<ul>\s*<li>([\s\S]*)<\/li>\s*<\/ul>\s*$/i);
  if (wrapped) {
    const inner = decodeHtmlEntities(wrapped[1].trim());
    if (/<[a-z][\s\S]*>/i.test(inner) || /&lt;[a-z]/i.test(wrapped[1])) {
      s = decodeHtmlEntities(inner);
    }
  }

  // One more decode pass if tags still look escaped
  if (/&lt;[a-z]/i.test(s)) {
    s = decodeHtmlEntities(s);
  }
  return s;
}

export function sanitizeProductHtml(dirty) {
  const raw = normalizeProductHtmlInput(dirty);
  if (!raw) return "";
  return sanitizeHtml(raw, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTR,
    allowedSchemes: ["http", "https", "mailto"],
    // Drop Shopify/editor junk attributes (data-*, style, class, etc.)
    allowedClasses: {},
    transformTags: {
      // Live URL for old/merged links; dead links become plain text.
      a: transformContentLink,
      h1: "h2",
    },
  });
}

/** Category / FAQ HTML — structural tags + details/summary for FAQ blocks. */
export function sanitizeCategoryHtml(dirty) {
  const raw = decodeHtmlEntities(String(dirty || "").trim());
  if (!raw) return "";
  return sanitizeHtml(raw, {
    allowedTags: [
      "h2",
      "h3",
      "p",
      "ul",
      "ol",
      "li",
      "strong",
      "em",
      "b",
      "i",
      "br",
      "a",
      "details",
      "summary",
    ],
    allowedAttributes: ALLOWED_ATTR,
    allowedSchemes: ["http", "https", "mailto"],
    allowedClasses: {},
    transformTags: {
      // Live URL for old/merged links; dead links become plain text.
      a: transformContentLink,
      h1: "h2",
    },
  });
}

/**
 * Plain text with readable table separators: "Product: … . Fits: … . Material: …".
 * Used for Product JSON-LD so th/td cells do not run together after tag strip.
 */
export function toPlainTextWithTableSeparators(htmlOrText, maxLen = 0) {
  let s = decodeHtmlEntities(String(htmlOrText || ""));
  if (!s) return "";
  // Each table row → "Label: Value. "
  s = s.replace(/<tr[^>]*>\s*<t[hd][^>]*>([\s\S]*?)<\/t[hd]>\s*<t[hd][^>]*>([\s\S]*?)<\/t[hd]>\s*<\/tr>/gi, (_, a, b) => {
    const label = String(a).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const value = String(b).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (!label && !value) return " ";
    if (!label) return `${value}. `;
    return `${label}: ${value}. `;
  });
  s = s
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!maxLen || s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function toPlainText(htmlOrText, maxLen = 0) {
  return toPlainTextWithTableSeparators(htmlOrText, maxLen);
}

/** CMS / static pages — slightly broader tags, still no scripts/handlers. */
export function sanitizePageHtml(dirty) {
  const raw = decodeHtmlEntities(String(dirty || "").trim());
  if (!raw) return "";
  return sanitizeHtml(raw, {
    allowedTags: [
      ...ALLOWED_TAGS,
      "h4",
      "div",
      "span",
      "img",
      "blockquote",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
    ],
    allowedAttributes: {
      ...ALLOWED_ATTR,
      img: ["src", "alt", "width", "height", "loading"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedClasses: {},
    transformTags: {
      // Live URL for old/merged links; dead links become plain text.
      a: transformContentLink,
    },
  });
}

/** Blog posts — same allowlist as CMS pages, plus policy-conflict scrub. */
export function sanitizeBlogHtml(dirty) {
  return scrubPolicyConflictHtml(sanitizePageHtml(dirty));
}
