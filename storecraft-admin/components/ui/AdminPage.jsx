/**
 * Shared building blocks so every admin page has the same header, number
 * boxes and spacing as Dashboard and Orders. Styles live in globals.css (.adm-*).
 */
"use client";

import { useEffect, useRef } from "react";
import { MoreHorizontal, Search } from "lucide-react";

export function AdminPage({ narrow = false, wide = false, className = "", children }) {
  return (
    <div className={`adm-page${narrow ? " adm-narrow" : ""}${wide ? " adm-wide" : ""}${className ? ` ${className}` : ""}`}>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="adm-head">
      <div className="adm-head-text">
        <h1 className="adm-title">{title}</h1>
        {subtitle ? <p className="adm-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="adm-actions">{actions}</div> : null}
    </header>
  );
}

/** items: [{ label, value, note?, tone?: "crit" }] */
export function StatRow({ items, label = "Summary" }) {
  const list = (items || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <section className="adm-stats" aria-label={label}>
      {list.map((it) => (
        <div key={it.label} className={`adm-stat${it.tone === "crit" ? " adm-stat-crit" : ""}`}>
          <p className="adm-stat-label" title={it.label}>
            {it.label}
          </p>
          <p className="adm-stat-value" title={typeof it.value === "string" ? it.value : undefined}>
            {it.value ?? "—"}
          </p>
          {it.note ? <p className="adm-stat-note">{it.note}</p> : null}
        </div>
      ))}
    </section>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search", label, ...rest }) {
  return (
    <label className="adm-search">
      <Search aria-hidden />
      <span className="sr-only">{label || placeholder}</span>
      <input
        type="search"
        className="adm-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        {...rest}
      />
    </label>
  );
}

/** options: [{ value, label, count? }] */
export function Segmented({ value, onChange, options, label = "Filter" }) {
  return (
    <div className="adm-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count != null ? <span className="adm-count">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, totalPages, onPage, summary }) {
  if (!totalPages || totalPages <= 1) return summary ? <div className="adm-card-foot">{summary}</div> : null;
  return (
    <div className="adm-card-foot">
      <span>{summary || `Page ${page} of ${totalPages}`}</span>
      <div className="adm-actions">
        <button type="button" className="adm-btn adm-btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button
          type="button"
          className="adm-btn adm-btn-sm"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

/** "More" dropdown for row actions. Closes on outside click, Escape, or after picking an item. */
export function MoreMenu({ label = "More actions", children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const close = (e) => {
      if (!el.open) return;
      if (e.type === "keydown" ? e.key === "Escape" : !el.contains(e.target)) el.open = false;
    };
    const pick = (e) => {
      if (e.target.closest("[role=menuitem]")) el.open = false;
    };
    // Tables scroll sideways, which would clip a normal dropdown, so place it fixed to the screen.
    const place = () => {
      if (!el.open) return;
      const list = el.querySelector(".adm-menu-list");
      const btn = el.querySelector("summary");
      if (!list || !btn) return;
      const r = btn.getBoundingClientRect();
      const h = list.offsetHeight;
      const below = r.bottom + 4 + h <= window.innerHeight - 8;
      list.style.top = `${below ? r.bottom + 4 : Math.max(8, r.top - 4 - h)}px`;
      list.style.left = `${Math.max(8, r.right - list.offsetWidth)}px`;
    };
    const shut = () => {
      if (el.open) el.open = false;
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    el.addEventListener("click", pick);
    el.addEventListener("toggle", place);
    window.addEventListener("scroll", shut, true);
    window.addEventListener("resize", shut);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
      el.removeEventListener("click", pick);
      el.removeEventListener("toggle", place);
      window.removeEventListener("scroll", shut, true);
      window.removeEventListener("resize", shut);
    };
  }, []);
  return (
    <details ref={ref} className="adm-menu">
      <summary className="adm-btn adm-btn-sm" aria-label={label} title={label}>
        <MoreHorizontal aria-hidden />
      </summary>
      <div className="adm-menu-list" role="menu">
        {children}
      </div>
    </details>
  );
}
