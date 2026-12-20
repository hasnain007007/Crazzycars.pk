"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { useCheckoutMessages } from "@/context/StoreSettingsContext";
import { formatPrice } from "@/lib/currency";
import { productPath } from "@/lib/productPath";
import { EmptyArt } from "@/components/store/EmptyArt";
import { thumbImgProps } from "@/lib/thumbImg";

function lineIdentity(item, index) {
  return String(item?._id || item?.id || item?.itemId || item?.productId || index);
}

export function CartPageView() {
  const { items, subtotal, removeItem, updateQuantity, checkoutUrl } = useCart();
  const checkoutMessages = useCheckoutMessages();
  const emptyMsg = checkoutMessages.cartEmptyMessage || "Your cart is empty";
  const checkoutHref = checkoutUrl || "/checkout";

  return (
    <div className="min-h-[60vh] bg-[var(--bg,#fff)] py-8 md:py-12">
      <div className="store-container mx-auto max-w-3xl px-4">
        <h1 className="text-2xl font-bold text-[var(--text,#111)] md:text-3xl">Your cart</h1>
        <p className="mt-1 text-sm text-[var(--muted,#6B7280)]">
          {items.length
            ? `${items.length} item${items.length === 1 ? "" : "s"}`
            : "Nothing here yet."}
        </p>

        {!items.length ? (
          <div className="mt-10 rounded-xl border border-[var(--border,#E5E5E5)] bg-white px-6 py-12 text-center">
            <EmptyArt variant="cart" size={150} />
            <p className="mt-2 text-lg font-semibold text-[#111]">{emptyMsg}</p>
            <p className="mt-2 text-sm text-[#4B5563]">
              Browse accessories for your car, then come back to checkout.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--primary,#111)] px-5 text-sm font-semibold text-white"
            >
              Continue shopping
            </Link>
          </div>
        ) : (
          <>
            <ul className="mt-6 space-y-4">
              {items.map((item, index) => {
                const itemId = lineIdentity(item, index);
                const price = Number(item.price ?? item.pricing?.regularPrice ?? 0) || 0;
                const imageUrl =
                  item.image ||
                  (Array.isArray(item.images) ? item.images[0] : null) ||
                  item.media?.images?.[0]?.url ||
                  "";
                const qty = Number(item.quantity) || 1;
                return (
                  <li
                    key={`${itemId}-${item.variationLabel || ""}-${index}`}
                    className="flex gap-4 rounded-xl border border-[var(--border,#E5E5E5)] bg-white p-3 md:p-4"
                  >
                    <Link
                      href={productPath(item)}
                      className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100"
                    >
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img {...thumbImgProps(imageUrl)} alt="" className="h-full w-full object-cover" />
                      ) : null}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={productPath(item)}
                        className="font-medium text-[#111] hover:text-[var(--primary)]"
                      >
                        {item.name}
                      </Link>
                      {item.variationLabel ? (
                        <p className="text-xs text-[#6B7280]">{item.variationLabel}</p>
                      ) : null}
                      {Array.isArray(item.selectedAddOns) && item.selectedAddOns.length ? (
                        <p className="text-xs text-[#6B7280]">+ {item.selectedAddOns.map((x) => x.name).join(", ")}</p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-lg"
                            aria-label="Decrease quantity"
                            onClick={() => {
                              if (qty <= 1) removeItem(itemId);
                              else updateQuantity(itemId, qty - 1);
                            }}
                          >
                            −
                          </button>
                          <span className="min-w-[2rem] text-center text-sm font-semibold">{qty}</span>
                          <button
                            type="button"
                            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-lg"
                            aria-label="Increase quantity"
                            onClick={() => updateQuantity(itemId, qty + 1)}
                          >
                            +
                          </button>
                        </div>
                        <p className="text-sm font-bold">{formatPrice(price * qty)}</p>
                      </div>
                      <button
                        type="button"
                        className="mt-2 text-xs text-[#6B7280] underline hover:text-[#111]"
                        onClick={() => removeItem(itemId)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-8 rounded-xl border border-[var(--border,#E5E5E5)] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#6B7280]">Subtotal</span>
                <span className="text-xl font-bold">{formatPrice(subtotal)}</span>
              </div>
              <p className="mt-1 text-xs text-[#6B7280]">
                Delivery is calculated at checkout. Cash on Delivery available on eligible items.
              </p>
              <Link
                href={checkoutHref}
                className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--primary,#111)] text-base font-semibold text-white"
              >
                Checkout
              </Link>
              <Link
                href="/shop"
                className="mt-3 block text-center text-sm text-[#6B7280] hover:text-[#111]"
              >
                Continue shopping
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
