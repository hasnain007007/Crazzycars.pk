/**
 * Many product descriptions start with an <h2> that repeats the product name, which
 * is already the page <h1>. Turn that one heading into a bold lead line so the page
 * has one clear main heading. Other headings are left as they are.
 */
const norm = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export function demoteTitleHeading(html, ...titles) {
  const names = new Set(titles.flat().map(norm).filter(Boolean));
  if (!html || !names.size) return html || "";
  return String(html).replace(/<h([12])(\s[^>]*)?>([\s\S]*?)<\/h\1>/i, (m, _lvl, _attrs, inner) =>
    names.has(norm(inner)) ? `<p><strong>${inner}</strong></p>` : m
  );
}
