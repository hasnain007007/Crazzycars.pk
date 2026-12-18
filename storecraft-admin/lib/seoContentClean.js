/** Server-side cleaning for SEO content fields saved from the admin. */
const str = (v, max) => String(v ?? "").trim().slice(0, max);

export function cleanFaq(list) {
  return (Array.isArray(list) ? list : [])
    .map((f) => ({ question: str(f?.question, 300), answer: str(f?.answer, 2000) }))
    .filter((f) => f.question && f.answer)
    .slice(0, 20);
}

export function cleanStringList(list, max = 300, count = 30) {
  return (Array.isArray(list) ? list : []).map((s) => str(s, max)).filter(Boolean).slice(0, count);
}

export function cleanTable(t) {
  if (!t || typeof t !== "object") return { caption: "", columns: [], rows: [] };
  const columns = cleanStringList(t.columns, 80, 8);
  const rows = (Array.isArray(t.rows) ? t.rows : [])
    .map((r) => (Array.isArray(r) ? r : []).slice(0, columns.length).map((c) => str(c, 200)))
    .filter((r) => r.some(Boolean))
    .slice(0, 40);
  return { caption: str(t.caption, 200), columns, rows };
}

export function cleanStatus(v) {
  return v === "published" ? "published" : "draft";
}

/** Long text (HTML allowed; the store sanitises before rendering). */
export function cleanLongText(v, max = 20000) {
  return str(v, max);
}
