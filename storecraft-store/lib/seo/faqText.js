import { decodeHtmlEntities } from "@/lib/sanitizeHtml";

const NAMED = { ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", rs: "₨" };

/**
 * HTML fragment → plain text for FAQ lists and FAQPage JSON-LD.
 * "LED &amp; Lighting" → "LED & Lighting". React escapes the text again when
 * it renders, so shoppers never see "&amp;amp;".
 */
export function faqTextFromHtml(html) {
  const noTags = String(html || "").replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(noTags)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}
