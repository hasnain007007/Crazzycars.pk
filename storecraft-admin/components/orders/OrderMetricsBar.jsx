/**
 * Shopify-style metrics bar above the orders list: a date range, then orders, items
 * ordered, returns, sent out, delivered and the average time from order to sending.
 * Each shows the change against the previous period and a small trend line.
 */
"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { OpPopover } from "./OpPopover";

export const METRIC_RANGES = [
  { id: "today", label: "Today", compare: "yesterday up to now" },
  { id: "yesterday", label: "Yesterday", compare: "the day before" },
  { id: "7d", label: "Last 7 days", compare: "the 7 days before" },
  { id: "30d", label: "Last 30 days", compare: "the 30 days before" },
];

function Spark({ data }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(1, ...data);
  const w = 56;
  const h = 22;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg className="op-m-spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden>
      <polyline points={pts} fill="none" />
    </svg>
  );
}

/** +12% / −8%; `inverse` when lower is better (returns, time to send). */
function Change({ cur, prev, inverse }) {
  if (cur == null || prev == null) return null;
  if (!prev) return null;
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (!pct) return <span className="op-m-delta is-flat">0%</span>;
  const good = inverse ? pct < 0 : pct > 0;
  return (
    <span className={`op-m-delta ${good ? "is-up" : "is-down"}`}>
      {pct > 0 ? "↑" : "↓"}
      {Math.abs(pct)}%
    </span>
  );
}

export function formatWait(hours) {
  if (hours == null) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 36) return `${Math.round(hours)} hr${Math.round(hours) === 1 ? "" : "s"}`;
  const d = Math.round((hours / 24) * 10) / 10;
  return `${d} days`;
}

export function OrderMetricsBar({ range, onRangeChange, onShowOrders }) {
  const [state, setState] = useState({ data: null, error: "" });

  useEffect(() => {
    let alive = true;
    fetch(`/api/orders/metrics?range=${range}`, { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!alive) return;
        if (j.success) setState({ data: j.data, error: "" });
        else setState({ data: null, error: j.error || "Couldn't load" });
      })
      .catch(() => alive && setState({ data: null, error: "Couldn't load" }));
    return () => {
      alive = false;
    };
  }, [range]);

  const m = state.data?.metrics;
  const r = METRIC_RANGES.find((x) => x.id === range) || METRIC_RANGES[0];
  const cell = (key, label, help, inverse = false) => {
    const v = m?.[key];
    return (
      <div className="op-m-cell" title={`${help}. Compared with ${r.compare}: ${v ? v.prev.toLocaleString() : "—"}`}>
        <span className="op-m-label">{label}</span>
        <span className="op-m-row">
          <span className="op-m-value">{v ? v.value.toLocaleString() : "—"}</span>
          {v ? <Change cur={v.value} prev={v.prev} inverse={inverse} /> : null}
        </span>
        {v ? <Spark data={v.series} /> : <span className="op-m-spark" />}
      </div>
    );
  };
  const tts = m?.timeToSend;

  return (
    <section className="op-metrics" aria-label="Order numbers for the selected dates">
      <OpPopover
        className="op-m-range"
        label={
          <>
            <CalendarDays size={15} aria-hidden />
            {r.label}
            <ChevronDown size={14} aria-hidden />
          </>
        }
        width={200}
      >
        {(close) => (
          <ul className="op-menu" role="listbox" aria-label="Dates">
            {METRIC_RANGES.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={x.id === range}
                  className="op-menu-item"
                  onClick={() => {
                    onRangeChange(x.id);
                    close();
                  }}
                >
                  {x.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </OpPopover>

      <button type="button" className="op-m-cell op-m-link" onClick={() => onShowOrders?.(range)} title={`Orders placed. Click to list them. Compared with ${r.compare}: ${m ? m.orders.prev : "—"}`}>
        <span className="op-m-label">Orders</span>
        <span className="op-m-row">
          <span className="op-m-value">{m ? m.orders.value.toLocaleString() : "—"}</span>
          {m ? <Change cur={m.orders.value} prev={m.orders.prev} /> : null}
        </span>
        {m ? <Spark data={m.orders.series} /> : <span className="op-m-spark" />}
      </button>
      {cell("items", "Items ordered", "Pieces in the orders placed")}
      {cell("returns", "Returns", "Orders that came back", true)}
      {cell("sent", "Sent out", "Orders handed to the courier")}
      {cell("delivered", "Delivered", "Orders the courier delivered")}
      <div className="op-m-cell" title={`Average time from the order to handing it to the courier. ${r.compare}: ${formatWait(tts?.prevHours)}`}>
        <span className="op-m-label">Time to send</span>
        <span className="op-m-row">
          <span className="op-m-value">{formatWait(tts?.hours)}</span>
          {tts ? <Change cur={tts.hours} prev={tts.prevHours} inverse /> : null}
        </span>
        <span className="op-m-spark" />
      </div>
      {state.error ? <span className="op-m-error">{state.error}</span> : null}
    </section>
  );
}
