"use client";

/**
 * Small editors for SEO content fields (FAQs, lists, tables). Plain admin look.
 * Each field shows on the website only when it is filled.
 */
const input = { width: "100%", border: "1px solid #e5e7eb", borderRadius: 8, padding: "8px 10px", fontSize: 13 };
const btn = { border: "1px solid #e5e7eb", background: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 12, cursor: "pointer" };
const labelStyle = { display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600, color: "#374151" };
const hint = { fontSize: 11, color: "#6b7280", margin: "4px 0 0" };

export function FieldLabel({ children, help }) {
  return (
    <div style={{ marginBottom: 6 }}>
      <span style={labelStyle}>{children}</span>
      {help ? <p style={hint}>{help}</p> : null}
    </div>
  );
}

export function TextAreaField({ label, help, value, onChange, rows = 4, placeholder = "" }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <FieldLabel help={help}>{label}</FieldLabel>
      <textarea
        style={{ ...input, minHeight: rows * 22 }}
        rows={rows}
        value={value || ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function FaqListEditor({ label = "FAQs", help, value, onChange }) {
  const items = Array.isArray(value) ? value : [];
  const set = (i, patch) => onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  return (
    <div style={{ marginBottom: 14 }}>
      <FieldLabel help={help || "Shown on the page and to Google (FAQ schema). Leave empty to hide."}>{label}</FieldLabel>
      {items.map((it, i) => (
        <div key={i} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8, marginBottom: 8 }}>
          <input style={input} placeholder="Question" value={it.question || ""} onChange={(e) => set(i, { question: e.target.value })} />
          <textarea
            style={{ ...input, marginTop: 6 }}
            rows={2}
            placeholder="Answer"
            value={it.answer || ""}
            onChange={(e) => set(i, { answer: e.target.value })}
          />
          <button type="button" style={{ ...btn, marginTop: 6 }} onClick={() => onChange(items.filter((_, idx) => idx !== i))}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" style={btn} onClick={() => onChange([...items, { question: "", answer: "" }])}>
        + Add question
      </button>
    </div>
  );
}

export function StringListEditor({ label, help, value, onChange, placeholder = "", numbered = false }) {
  const items = Array.isArray(value) ? value : [];
  return (
    <div style={{ marginBottom: 14 }}>
      <FieldLabel help={help}>{label}</FieldLabel>
      {items.map((it, i) => (
        <div key={i} style={{ display: "flex", gap: 6, marginBottom: 6, alignItems: "center" }}>
          {numbered ? <span style={{ width: 18, fontSize: 12, color: "#6b7280" }}>{i + 1}.</span> : null}
          <input
            style={input}
            value={it || ""}
            placeholder={placeholder}
            onChange={(e) => onChange(items.map((x, idx) => (idx === i ? e.target.value : x)))}
          />
          <button type="button" style={btn} onClick={() => onChange(items.filter((_, idx) => idx !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" style={btn} onClick={() => onChange([...items, ""])}>
        + Add
      </button>
    </div>
  );
}

/** Comparison table: column headings + rows of cells. */
export function TableEditor({ label = "Comparison table", help, value, onChange }) {
  const t = value && typeof value === "object" ? value : {};
  const columns = Array.isArray(t.columns) ? t.columns : [];
  const rows = Array.isArray(t.rows) ? t.rows : [];
  const update = (patch) => onChange({ caption: t.caption || "", columns, rows, ...patch });
  const width = Math.max(columns.length, 1);
  return (
    <div style={{ marginBottom: 14 }}>
      <FieldLabel help={help || "Shown as a table on the page. Leave empty to hide."}>{label}</FieldLabel>
      <input style={{ ...input, marginBottom: 6 }} placeholder="Caption (optional)" value={t.caption || ""} onChange={(e) => update({ caption: e.target.value })} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${width}, minmax(90px, 1fr)) auto`, gap: 4 }}>
        {columns.map((c, ci) => (
          <input
            key={`h${ci}`}
            style={{ ...input, fontWeight: 700 }}
            placeholder={`Column ${ci + 1}`}
            value={c}
            onChange={(e) => update({ columns: columns.map((x, i) => (i === ci ? e.target.value : x)) })}
          />
        ))}
        <span />
        {rows.map((r, ri) => (
          <div key={`r${ri}`} style={{ display: "contents" }}>
            {Array.from({ length: width }, (_, ci) => (
              <input
                key={ci}
                style={input}
                value={(r || [])[ci] || ""}
                onChange={(e) =>
                  update({
                    rows: rows.map((row, i) => (i === ri ? Array.from({ length: width }, (_, k) => (k === ci ? e.target.value : (row || [])[k] || "")) : row)),
                  })
                }
              />
            ))}
            <button type="button" style={btn} onClick={() => update({ rows: rows.filter((_, i) => i !== ri) })}>
              ✕
            </button>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        <button type="button" style={btn} onClick={() => update({ columns: [...columns, ""], rows: rows.map((r) => [...(r || []), ""]) })}>
          + Column
        </button>
        <button type="button" style={btn} onClick={() => update({ rows: [...rows, Array.from({ length: width }, () => "")] })}>
          + Row
        </button>
        {columns.length ? (
          <button type="button" style={btn} onClick={() => update({ columns: columns.slice(0, -1), rows: rows.map((r) => (r || []).slice(0, -1)) })}>
            − Column
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** "Draft / Published" switch for a block of SEO content (car page, category, product). */
export function ContentStatusSwitch({ value, onChange }) {
  const published = value === "published";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, fontSize: 13 }}>
      <span style={{ fontWeight: 600, color: "#374151" }}>Show on website:</span>
      <button type="button" style={{ ...btn, background: published ? "#fff" : "#111827", color: published ? "#111827" : "#fff" }} onClick={() => onChange("draft")}>
        Draft (hidden)
      </button>
      <button type="button" style={{ ...btn, background: published ? "#111827" : "#fff", color: published ? "#fff" : "#111827" }} onClick={() => onChange("published")}>
        Published
      </button>
    </div>
  );
}
