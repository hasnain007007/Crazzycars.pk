"use client";

import { useEffect } from "react";

export const ADMIN_SEARCH_EVENT = "admin:search";

/**
 * Lets the top-bar search fill a list page's own search box.
 * Reads `?q=` once on arrival, and listens for the top-bar event when the page is already open.
 * @param {(q: string) => void} setSearch
 */
export function useAdminSearchSeed(setSearch) {
  useEffect(() => {
    const id = setTimeout(() => {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) setSearch(q);
    }, 0);
    const on = (e) => {
      if (typeof e?.detail?.q === "string") setSearch(e.detail.q);
    };
    window.addEventListener(ADMIN_SEARCH_EVENT, on);
    return () => {
      clearTimeout(id);
      window.removeEventListener(ADMIN_SEARCH_EVENT, on);
    };
  }, [setSearch]);
}
