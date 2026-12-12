"use client";

import { useState } from "react";
import { DASHBOARD_RANGES } from "@/lib/dashboardRanges";

/** Period picker: one select, plus two dates and Apply when "Custom" is chosen. */
export function DashboardDateRange({ rangeId, from, to, onChange, loading }) {
  const [draftFrom, setDraftFrom] = useState(from || "");
  const [draftTo, setDraftTo] = useState(to || "");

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
      <select id="dashboard-range" value={rangeId} disabled={loading} onChange={(e) => onSelect(e.target.value)} className="dsh-select">
        {DASHBOARD_RANGES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>

      {rangeId === "custom" ? (
        <>
          <input
            type="date"
            aria-label="From"
            value={draftFrom}
            onChange={(e) => setDraftFrom(e.target.value)}
            className="dsh-select px-2"
          />
          <span className="dsh-sub">to</span>
          <input
            type="date"
            aria-label="To"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
            className="dsh-select px-2"
          />
          <button type="button" onClick={applyCustom} disabled={loading || !draftFrom || !draftTo} className="dsh-btn disabled:opacity-50">
            Apply
          </button>
        </>
      ) : null}
    </div>
  );
}
