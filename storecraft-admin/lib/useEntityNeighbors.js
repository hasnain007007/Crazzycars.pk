"use client";

import { useEffect, useState } from "react";

const NO_NEIGHBORS = Object.freeze({ prev: null, next: null });

/**
 * Fetch neighbors from `/api/.../[id]/neighbors`.
 * @param {string|null|undefined} id
 * @param {string} apiBase e.g. "/api/coupons" → GET `${apiBase}/${id}/neighbors`
 */
export function useEntityNeighbors(id, apiBase) {
  const base = String(apiBase || "").replace(/\/$/, "");
  const key = id && base ? `${base}/${id}` : null;
  // Results remember which record they are for, so a stale answer is never shown.
  const [found, setFound] = useState({ key: null, prev: null, next: null });

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${key}/neighbors`, { credentials: "include" });
        const json = await res.json();
        if (cancelled || !res.ok || !json.success) return;
        setFound({ key, prev: json.prev || json.previous || null, next: json.next || null });
      } catch {
        if (!cancelled) setFound({ key, prev: null, next: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  return found.key === key && key ? found : NO_NEIGHBORS;
}
