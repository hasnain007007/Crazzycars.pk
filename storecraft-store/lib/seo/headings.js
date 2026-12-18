/**
 * Many product descriptions start with an <h2> that repeats (or nearly repeats) the
 * product name, which is already the page <h1>. That one heading becomes a bold lead
 * line so the page has one clear main heading. Other headings are left as they are.
 *
 * "Repeat" = after normalising, one starts with the other, or they are more than 80%
 * the same (edit distance). Shared with scripts/seo/check.mjs.
 */
export const norm = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^a-z0-9&+ -]/gi, " ")
    .replace(/\s*-\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

function editDistance(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** True when heading `h2` repeats or nearly repeats `h1`. */
export function isNearDuplicateHeading(h1, h2) {
  const a = norm(h1);
  const b = norm(h2);
  if (!a || !b) return false;
  if (a === b) return true;
  if (b.startsWith(a) || (a.startsWith(b) && b.length >= 12)) return true;
  const sim = 1 - editDistance(a, b) / Math.max(a.length, b.length);
  return sim > 0.8;
}

export function demoteTitleHeading(html, ...titles) {
  const names = titles.flat().map((t) => String(t || "").trim()).filter(Boolean);
  if (!html || !names.length) return html || "";
  return String(html).replace(/<h([12])(\s[^>]*)?>([\s\S]*?)<\/h\1>/i, (m, _lvl, _attrs, inner) =>
    names.some((n) => isNearDuplicateHeading(n, inner)) ? `<p><strong>${inner}</strong></p>` : m
  );
}
