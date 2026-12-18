"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FaqListEditor, StringListEditor, TextAreaField } from "@/components/seo-content/ContentFieldEditors";

const card = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 14 };
const btn = { border: "1px solid #e5e7eb", background: "#fff", borderRadius: 8, padding: "8px 12px", fontSize: 13, cursor: "pointer" };
const primary = { ...btn, background: "var(--a-solid, #111827)", color: "#fff", border: "none", fontWeight: 600 };

/** Admin › Car pages: text shown on /cars/<slug> (intro, buying guide, FAQs, variants, upgrades). */
export default function CarPagesManager() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("all");
  const [openId, setOpenId] = useState("");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadList = async () => {
    const j = await (await fetch("/api/car-pages", { credentials: "include" })).json().catch(() => ({}));
    if (j.success) setRows(j.data);
  };
  useEffect(() => {
    loadList();
  }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (only === "drafts" && !r.draftWaiting) return false;
      if (only === "empty" && (r.hasIntro || r.hasGuide)) return false;
      return !s || r.name.toLowerCase().includes(s) || r.slug.includes(s);
    });
  }, [rows, q, only]);

  const open = async (id) => {
    setOpenId(id);
    setForm(null);
    const j = await (await fetch(`/api/car-pages/${id}`, { credentials: "include" })).json().catch(() => ({}));
    if (!j.success) return toast.error(j.error || "Could not load");
    const d = j.data;
    setForm({
      name: d.displayName,
      slug: d.slug,
      pageIntro: d.pageIntro || "",
      buyingGuide: d.buyingGuide || "",
      faq: d.faq || [],
      variantsNote: d.variantsNote || "",
      popularUpgrades: d.popularUpgrades || [],
      seoDraft: d.seoDraft?.savedAt ? d.seoDraft : null,
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const { name, slug, seoDraft, clearDraft, ...body } = form;
      const res = await fetch(`/api/car-pages/${openId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, ...(clearDraft ? { seoDraft: null } : {}) }),
      });
      const j = await res.json();
      if (!j.success) throw new Error(j.error || "Save failed");
      toast.success("Saved. The car page is updated.");
      await loadList();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: 24, display: "grid", gridTemplateColumns: "minmax(260px, 340px) 1fr", gap: 16, alignItems: "start" }}>
      <div style={card}>
        <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>Car pages</h2>
        <p style={{ margin: "0 0 10px", fontSize: 12, color: "#6b7280" }}>Text shown on each car page. Empty fields are hidden.</p>
        <input style={{ ...btn, width: "100%", cursor: "text", marginBottom: 8 }} placeholder="Search cars" value={q} onChange={(e) => setQ(e.target.value)} />
        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
          {[
            ["all", "All"],
            ["drafts", "Draft waiting"],
            ["empty", "No text yet"],
          ].map(([k, l]) => (
            <button key={k} type="button" style={only === k ? primary : btn} onClick={() => setOnly(k)}>
              {l}
            </button>
          ))}
        </div>
        <div style={{ maxHeight: "70vh", overflow: "auto" }}>
          {shown.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => open(r.id)}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 6px", border: "none", borderBottom: "1px solid #f3f4f6", background: openId === r.id ? "#f9fafb" : "#fff", cursor: "pointer" }}
            >
              <span style={{ fontSize: 13, fontWeight: 600 }}>{r.name}</span>
              <span style={{ display: "block", fontSize: 11, color: "#6b7280" }}>
                {r.draftWaiting ? "Draft waiting · " : ""}
                {r.hasIntro ? "Intro · " : ""}
                {r.hasGuide ? "Guide · " : ""}
                {r.faqCount} FAQs
              </span>
            </button>
          ))}
        </div>
      </div>

      <div>
        {!openId ? (
          <div style={card}>Choose a car on the left.</div>
        ) : !form ? (
          <div style={card}>Loading…</div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {form.seoDraft ? (
              <div style={{ ...card, borderColor: "#f59e0b", background: "#fffbeb" }}>
                <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>A draft is waiting</h3>
                <p style={{ margin: "0 0 8px", fontSize: 13, color: "#92400e" }}>
                  {form.seoDraft.note || "Intro, buying guide and FAQs were prepared for this car."} Check any [[OWNER: …]] notes, then save.
                </p>
                <button
                  type="button"
                  style={btn}
                  onClick={() => {
                    const d = form.seoDraft;
                    setForm((f) => ({
                      ...f,
                      pageIntro: d.pageIntro || f.pageIntro,
                      buyingGuide: d.buyingGuide || f.buyingGuide,
                      faq: (d.faq || []).length ? d.faq : f.faq,
                      variantsNote: d.variantsNote || f.variantsNote,
                      seoDraft: null,
                      clearDraft: true,
                    }));
                    toast.success("Draft loaded. Review it, then save.");
                  }}
                >
                  Load draft into editor
                </button>
              </div>
            ) : null}
            <div style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15 }}>{form.name}</h3>
                <a href={`https://crazzycars.pk/cars/${form.slug}`} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>
                  View page ↗
                </a>
              </div>
              <TextAreaField label="Intro (above the products)" help="150–250 words. Start with a direct answer. HTML allowed." rows={6} value={form.pageIntro} onChange={(v) => setForm((f) => ({ ...f, pageIntro: v }))} />
              <TextAreaField label="Buying guide (below the products)" help="300–600 words. Use <h2> questions. HTML allowed." rows={12} value={form.buyingGuide} onChange={(v) => setForm((f) => ({ ...f, buyingGuide: v }))} />
              <FaqListEditor value={form.faq} onChange={(v) => setForm((f) => ({ ...f, faq: v }))} />
              <TextAreaField label="Variants these parts fit" help="e.g. which trims or facelifts. Only what you have checked." rows={2} value={form.variantsNote} onChange={(v) => setForm((f) => ({ ...f, variantsNote: v }))} />
              <StringListEditor label="Popular upgrades" help="Product addresses (slugs), up to 8." value={form.popularUpgrades} onChange={(v) => setForm((f) => ({ ...f, popularUpgrades: v }))} />
              <button type="button" style={primary} disabled={saving} onClick={save}>
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
