"use client";

import { useCallback, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { settleListing } from "./microMotion";

/**
 * Sort and filter without a silent wait: the old products fade back while the new ones are on their
 * way ("TEN MOVES" in globals.css), then the new ones settle in.
 */
export function useListingNav() {
  const router = useRouter();
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!pending) return undefined;
    const root = document.documentElement;
    root.dataset.listing = "busy";
    return () => {
      delete root.dataset.listing;
      settleListing();
    };
  }, [pending]);

  return useCallback((how, href) => start(() => router[how](href, { scroll: false })), [router]);
}
