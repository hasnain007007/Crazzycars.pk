/**
 * Dashboard building blocks: card shell, change badge, number formats, skeletons.
 * Styling lives in globals.css under `.dsh` (same look as the Orders page).
 */
"use client";

import Link from "next/link";

const PK = "en-PK";

/** Rs. 1,209,045 */
export function money(n) {
  const v = Math.round(Number(n) || 0);
  return `Rs ${v.toLocaleString(PK)}`;
}

/** Rs 1.2M / Rs 452k — for axes and tight spaces. */
export function moneyShort(n) {
  const v = Number(n) || 0;
  const a = Math.abs(v);
  if (a >= 10_000_000) return `Rs ${(v / 1_000_000).toFixed(0)}M`;
  if (a >= 1_000_000) return `Rs ${(v / 1_000_000).toFixed(1)}M`;
  if (a >= 10_000) return `Rs ${Math.round(v / 1000)}k`;
  if (a >= 1000) return `Rs ${(v / 1000).toFixed(1)}k`;
  return `Rs ${Math.round(v)}`;
}

export function num(n) {
  return Math.round(Number(n) || 0).toLocaleString(PK);
}

export function pct(n, digits = 1) {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  const v = Number(n);
  return `${v.toFixed(Number.isInteger(v) ? 0 : digits)}%`;
}

/** Percent change a→b, null when there is nothing to compare against. */
export function change(current, previous) {
  const c = Number(current);
  const p = Number(previous);
  if (!Number.isFinite(c) || !Number.isFinite(p) || p === 0) return null;
  return ((c - p) / Math.abs(p)) * 100;
}

/**
 * Up / down badge. `inverse` for metrics where down is good (returns, cancellations).
 * Shows "—" style flat badge when the change is tiny; nothing when there is no comparison.
 */
export function Delta({ value, inverse = false, title, className = "" }) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const v = Number(value);
  const a = Math.abs(v);
  const flat = a < 0.5;
  const good = inverse ? v < 0 : v > 0;
  const cls = flat ? "dsh-flat" : good ? "dsh-up" : "dsh-down";
  const arrow = flat ? "" : v > 0 ? "↑" : "↓";
  const text = flat ? "0%" : `${a < 10 ? a.toFixed(1) : Math.round(a).toLocaleString(PK)}%`;
  return (
    <span className={`dsh-badge ${cls} ${className}`} title={title}>
      {arrow ? <span aria-hidden>{arrow}</span> : null}
      <span className="sr-only">{flat ? "No change" : v > 0 ? "Up" : "Down"}</span>
      {text}
    </span>
  );
}

export function Card({ title, subtitle, action, children, className = "", bodyClassName = "", id }) {
  return (
    <section id={id} className={`dsh-card ${className}`}>
      {title || action ? (
        <header className="flex items-start justify-between gap-3 px-4 pt-4 md:px-5">
          <div className="min-w-0">
            {title ? <h2 className="dsh-h">{title}</h2> : null}
            {subtitle ? <p className="dsh-sub mt-0.5">{subtitle}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className={bodyClassName || "px-4 pb-4 pt-3 md:px-5 md:pb-5"}>{children}</div>
    </section>
  );
}

export function CardLink({ href, children }) {
  return (
    <Link href={href} className="dsh-link">
      {children}
    </Link>
  );
}

export function Skeleton({ className = "h-4 w-24" }) {
  return <span aria-hidden className={`dsh-skel block ${className}`} />;
}

export function Empty({ children }) {
  return <p className="dsh-sub py-6 text-center">{children}</p>;
}

/** Thin horizontal share bar. */
export function Meter({ value, max = 100, color }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (Number(value) / max) * 100)) : 0;
  return (
    <div className="dsh-meter" role="presentation">
      <span style={{ width: `${w}%`, ...(color ? { background: color } : null) }} />
    </div>
  );
}
