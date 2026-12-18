"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";

/** The original-data page (/insights/…): preview it, then publish when happy. */
export default function InsightsPageCard() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/insights-page", { credentials: "include" })
      .then((r) => r.json())
      .then((j) => j.success && setData(j))
      .catch(() => {});
  }, []);

  if (!data) return null;

  async function setPublished(published) {
    if (published && !window.confirm("Make the 2026 data page public and link it from the footer, About page and llms.txt?")) return;
    setBusy(true);
    try {
      const j = await fetch("/api/insights-page", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published }),
      }).then((r) => r.json());
      if (!j.success) throw new Error(j.error || "Could not save");
      setData((d) => ({ ...d, published }));
      toast.success(published ? "Data page is live" : "Data page hidden");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="adm-card" style={{ marginBottom: 16 }}>
      <div className="adm-card-pad" style={{ display: "flex", gap: 16, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <div>
          <p style={{ margin: 0, fontWeight: 600 }}>Insights page: Car accessories in Pakistan 2026</p>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--a-sub)" }}>
            Built from your order data (no names, phones or addresses). {data.published ? "Public now." : "Not public yet — only you can see the preview."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {data.previewUrl ? (
            <a className="adm-btn adm-btn-sm" href={data.published ? data.url : data.previewUrl} target="_blank" rel="noreferrer">
              {data.published ? "View page" : "Preview"}
            </a>
          ) : null}
          <button type="button" className={`adm-btn adm-btn-sm${data.published ? "" : " adm-btn-primary"}`} disabled={busy} onClick={() => setPublished(!data.published)}>
            {data.published ? "Unpublish" : "Publish"}
          </button>
        </div>
      </div>
    </section>
  );
}
