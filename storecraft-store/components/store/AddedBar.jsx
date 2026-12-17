"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/currency";
import { thumbImgProps } from "@/lib/thumbImg";

const SHOW_MS = 4500;

/**
 * "Added to cart" at the bottom, with the product photo and a way to the cart. Shown when something is
 * added from a product card (CartContext says "cart-added-note"), so the shopper can keep looking.
 * The product page opens the cart itself and does not need it.
 */
export default function AddedBar() {
  const { open, setOpen, subtotal, items } = useCart();
  const [note, setNote] = useState(null);

  useEffect(() => {
    let timer = 0;
    const onNote = (e) => {
      // Above whatever already sits at the bottom of the screen (menu bar, Buy now bar).
      let bottom = 0;
      for (const bar of document.querySelectorAll('nav[aria-label="Mobile navigation"],.pdp-purchase-actions')) {
        const r = bar.getBoundingClientRect();
        if (r.height && getComputedStyle(bar).position === "fixed" && r.top < window.innerHeight) bottom = Math.max(bottom, window.innerHeight - r.top);
      }
      setNote({ ...e.detail, bottom: bottom + 12, key: Date.now() });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setNote(null), SHOW_MS);
    };
    window.addEventListener("cart-added-note", onNote);
    return () => {
      window.removeEventListener("cart-added-note", onNote);
      window.clearTimeout(timer);
    };
  }, []);

  const count = items.reduce((n, i) => n + (Number(i.quantity) || 1), 0);
  return (
    <div role="status">
      {note && !open ? (
        <div key={note.key} className="added-bar" style={{ bottom: note.bottom }}>
          {note.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img {...thumbImgProps(note.image)} alt="" width={48} height={48} />
          ) : null}
          <p>
            <b>Added to cart</b>
            <span>
              {count} {count === 1 ? "item" : "items"} · {formatPrice(subtotal)}
            </span>
          </p>
          <button
            type="button"
            onClick={() => {
              setNote(null);
              setOpen(true);
            }}
          >
            View cart
          </button>
        </div>
      ) : null}
    </div>
  );
}
