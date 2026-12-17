"use client";

import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/currency";

/** A price that counts to its new value when it changes. The first value is shown as it is. */
export function RollingPrice({ value }) {
  const to = Number(value) || 0;
  const [shown, setShown] = useState(to);
  const now = useRef(to);

  useEffect(() => {
    const from = now.current;
    const set = (v) => {
      now.current = v;
      setShown(v);
    };
    if (from === to) return undefined;
    if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(to);
      return undefined;
    }
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / 420));
      set(p === 1 ? to : Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [to]);

  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatPrice(shown)}</span>;
}
