"use client";

import { useEffect } from "react";
import { StoreErrorFallback } from "@/components/store/StoreErrorFallback";

/**
 * Route error UI. Auto-recover once from stale-chunk / ChunkLoadError after deploys
 * (customers otherwise see a permanent "snag" until a hard refresh).
 */
export default function Error({ error, reset }) {
  useEffect(() => {
    const msg = String(error?.message || error || "");
    const digest = String(error?.digest || "");
    const chunkFail =
      /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|error loading dynamically imported module/i.test(
        msg
      ) || /chunk/i.test(digest);
    if (!chunkFail || typeof window === "undefined") return undefined;

    const key = "cc_chunk_reload";
    try {
      if (sessionStorage.getItem(key) === "1") return undefined;
      sessionStorage.setItem(key, "1");
    } catch {
      /* private mode — still try once via URL bump */
    }
    const url = new URL(window.location.href);
    url.searchParams.set("_ccr", String(Date.now()));
    window.location.replace(url.toString());
    return undefined;
  }, [error]);

  return <StoreErrorFallback reset={reset} />;
}
