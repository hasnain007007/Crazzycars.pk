"use client";

import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/currency";

/**
 * "Pay in full and save Rs. X": the same amount checkout takes off (the caller gets it from
 * computeAdvancePaymentDiscount). The bar fills and the number counts whenever the cart changes.
 * It shows what the shopper saves; it is not a target, so it never asks them to buy more.
 */
export function CartSaveBar({ amount }) {
  const [shown, setShown] = useState(amount);
  const last = useRef(0);
  useEffect(() => {
    const from = last.current;
    last.current = amount;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const t = calm ? 1 : Math.min(1, (now - t0) / 520);
      setShown(Math.round(from + (amount - from) * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [amount]);

  return (
    <div className="cart-save">
      <p>
        Pay in full and save <b>{formatPrice(shown)}</b>
      </p>
      <span className="cart-save__bar" aria-hidden>
        <i key={amount} />
      </span>
    </div>
  );
}
