/**
 * Shared blocks for owner-written SEO content. Each renders nothing when empty.
 * Plain, mature look (no gradients or glows).
 */
import Link from "next/link";

export function QuickAnswerBox({ text, label = "Quick answer" }) {
  const t = String(text || "").trim();
  if (!t) return null;
  return (
    <aside
      aria-label={label}
      style={{ border: "1px solid #E5E7EB", borderLeft: "4px solid #111", background: "#FAFAFA", borderRadius: 8, padding: "14px 16px", margin: "0 0 24px" }}
    >
      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#555" }}>{label}</p>
      <p style={{ margin: "6px 0 0", fontSize: 16, lineHeight: 1.6, color: "#222" }}>{t}</p>
    </aside>
  );
}

export function ComparisonTable({ table }) {
  const columns = (table?.columns || []).map((c) => String(c || "").trim());
  const rows = (table?.rows || []).filter((r) => Array.isArray(r) && r.some((c) => String(c || "").trim()));
  if (!columns.length || !rows.length) return null;
  return (
    <div style={{ overflowX: "auto", margin: "24px 0" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 15, lineHeight: 1.5 }}>
        {table.caption ? <caption style={{ textAlign: "left", fontWeight: 700, padding: "0 0 8px" }}>{table.caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col" style={{ textAlign: "left", borderBottom: "2px solid #111", padding: "8px 10px" }}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri}>
              {columns.map((_, ci) => (
                <td key={ci} style={{ borderBottom: "1px solid #EDEDED", padding: "8px 10px", verticalAlign: "top" }}>
                  {String(r[ci] || "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const pretty = (slug) =>
  String(slug || "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export function RelatedPageLinks({ cars = [], categories = [], title = "Related pages" }) {
  const items = [
    ...(cars || []).filter(Boolean).map((s) => ({ href: `/cars/${s}`, label: pretty(s) })),
    ...(categories || []).filter(Boolean).map((s) => ({ href: `/categories/${s}`, label: pretty(s) })),
  ];
  if (!items.length) return null;
  return (
    <nav aria-label={title} style={{ marginTop: 28 }}>
      <p style={{ fontWeight: 700, margin: "0 0 8px" }}>{title}</p>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href}>{it.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function NumberedSteps({ title, steps }) {
  const list = (steps || []).map((s) => String(s || "").trim()).filter(Boolean);
  if (!list.length) return null;
  return (
    <section style={{ marginTop: 20 }}>
      <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{title}</h2>
      <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
        {list.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </section>
  );
}

export function BulletList({ title, items }) {
  const list = (items || []).map((s) => String(s || "").trim()).filter(Boolean);
  if (!list.length) return null;
  return (
    <section style={{ marginTop: 20 }}>
      <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>{title}</h2>
      <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
        {list.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
    </section>
  );
}
