"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counts smoothly from the previous value to the new one (respects reduced motion).
 * `format` turns the in-between number into display text.
 */
export function AnimatedNumber({ value, format = (n) => Math.round(n).toLocaleString("en-PK"), duration = 900 }) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(target);
  const fromRef = useRef(target);
  const rafRef = useRef(0);

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const from = fromRef.current;
    if (reduced || from === target) {
      fromRef.current = target;
      setShown(target);
      return undefined;
    }
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      const v = from + (target - from) * e;
      setShown(v);
      fromRef.current = v;
      if (k < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  return <>{format(shown)}</>;
}
