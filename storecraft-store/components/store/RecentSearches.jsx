"use client";

import { useState } from "react";
import { clearSearches, readSearches } from "@/lib/recentItems";

/** Last searches on this phone, one tap to run again. Only mounted while the search sheet is open. */
export function RecentSearches({ onPick }) {
  const [terms, setTerms] = useState(readSearches);
  if (!terms.length) return null;
  return (
    <div className="recent-searches">
      <div className="recent-searches__head">
        <span>Recent searches</span>
        <button
          type="button"
          onClick={() => {
            clearSearches();
            setTerms([]);
          }}
        >
          Clear
        </button>
      </div>
      <div className="recent-searches__list">
        {terms.map((t) => (
          <button key={t} type="button" onClick={() => onPick(t)}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
