/**
 * FAQ written inside a post's body (an "FAQ" heading followed by questions). Used for
 * FAQPage schema only when the post has no structured FAQ list, so the schema always
 * matches what readers see. Supports:
 *   <p><strong>Question?</strong> Answer</p>
 *   <h3>Question?</h3><p>Answer</p>
 */
const strip = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

export function extractBodyFaq(html) {
  const src = String(html || "");
  const head = src.match(/<h[23][^>]*>\s*(?:FAQs?|Frequently asked questions)[^<]*<\/h[23]>/i);
  if (!head) return [];
  const rest = src.slice(head.index + head[0].length);
  const end = rest.search(/<h2[\s>]/i);
  const block = end >= 0 ? rest.slice(0, end) : rest;
  const out = [];
  for (const m of block.matchAll(/<p[^>]*>\s*<(?:strong|b)>([\s\S]*?)<\/(?:strong|b)>([\s\S]*?)<\/p>/gi)) {
    const q = strip(m[1]);
    const a = strip(m[2]);
    if (q.endsWith("?") && a) out.push({ question: q, answer: a });
  }
  for (const m of block.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const q = strip(m[1]);
    const a = strip(m[2]);
    if (q.endsWith("?") && a) out.push({ question: q, answer: a });
  }
  return out;
}
