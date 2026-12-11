"use client";

import { useEffect, useState } from "react";
import { DASHBOARD_RANGES } from "@/lib/dashboardRanges";

/**
 * Clean period control: select + optional custom dates (no pill clutter).
 */
const LIGHT =
  "border-slate-200 bg-white text-slate-800 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
const DARK = "border-white/15 bg-white/10 text-white backdrop-blur focus:border-teal-300/60 [color-scheme:dark]";

export function DashboardDateRange({ rangeId, from, to, onChange, loading, variant = "light" }) {
  const skin = variant === "dark" ? DARK : LIGHT;
  const [draftFrom, setDraftFrom] = useState(from || "");
  const [draftTo, setDraftTo] = useState(to || "");

  useEffect(() => {
    if (from) setDraftFrom(from);
    if (to) setDraftTo(to);
  }, [from, to]);

  const onSelect = (id) => {
    if (id === "custom") {
      onChange({ rangeId: "custom", from: draftFrom, to: draftTo });
      return;
    }
    onChange({ rangeId: id, from: "", to: "" });
  };

  const applyCustom = () => {
    if (!draftFrom || !draftTo) return;
    onChange({ rangeId: "custom", from: draftFrom, to: draftTo });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="dashboard-range">
        Period
      </label>
      <select
        id="dashboard-range"
        value={rangeId}
        disabled={loading}
        onChange={(e) => onSelect(e.target.value)}
        className={`h-9 rounded-lg border px-3 text-sm font-medium outline-none ${skin}`}
      >
        {DASHBOARD_RANGES.map((r) => (
          <option key={r.id} value={r.id} className={variant === "dark" ? "bg-[#0b2027] text-white" : undefined}>
            {r.label}
          </option>
        ))}
      </select>

      {rangeId === "custom" ? (
        <>
          <input
            type="date"
            value={draftFrom}
            onChange={(e) => setDraftFrom(e.target.value)}
            className={`h-9 rounded-lg border px-2 text-sm outline-none ${skin}`}
          />
          <span className={`text-xs ${variant === "dark" ? "text-white/50" : "text-slate-400"}`}>to</span>
          <input
            type="date"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
            className={`h-9 rounded-lg border px-2 text-sm outline-none ${skin}`}
          />
          <button
            type="button"
            onClick={applyCustom}
            disabled={loading || !draftFrom || !draftTo}
            className={`h-9 rounded-lg px-3 text-sm font-medium disabled:opacity-50 ${variant === "dark" ? "bg-gradient-to-b from-teal-300 to-emerald-400 text-[#05201b]" : "bg-slate-900 text-white dark:bg-white dark:text-slate-900"}`}
          >
            Apply
          </button>
        </>
      ) : null}
    </div>
  );
}
