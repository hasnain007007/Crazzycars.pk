"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";

/**
 * The red + on shop, category and car cards. It sits beside the card's link, never inside it.
 * A product with a colour or size to choose opens its page instead.
 */
export function CardQuickAdd({ item, href, needsOptions = false, className = "" }) {
  const { addItem } = useCart();
  const look = `card-quick-add ${className}`;
  if (needsOptions) {
    return (
      <Link prefetch={false} href={href} className={look} aria-label={`Choose options for ${item.name}`}>
        <span aria-hidden>+</span>
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={look}
      aria-label={`Add to cart: ${item.name}`}
      onClick={() => addItem({ ...item, quantity: 1, variationLabel: "", openCart: false, notify: true })}
    >
      <span aria-hidden>+</span>
    </button>
  );
}
