"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/currency";
import { EmptyArt } from "@/components/store/EmptyArt";
import { thumbImgProps } from "@/lib/thumbImg";
import {
  LEGACY_WISHLIST_CHANGE_EVENT,
  WISHLIST_CHANGE_EVENT,
  listenDualEvent,
} from "@/lib/clientStorageKeys";
import {
  getWishlistLocal,
  removeWishlistItem,
  syncWishlistWithAccount,
} from "@/lib/wishlistClient";

const PAGE_MIN_HEIGHT = "max(60vh, 600px)";

export default function WishlistPage() {
  const [items, setItems] = useState([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setItems(getWishlistLocal());
    void syncWishlistWithAccount().then((merged) => setItems(merged));
    return listenDualEvent(WISHLIST_CHANGE_EVENT, LEGACY_WISHLIST_CHANGE_EVENT, () => {
      setItems(getWishlistLocal());
    });
  }, []);

  const removeItem = async (id) => {
    const updated = await removeWishlistItem(id);
    setItems(updated);
  };

  // The same height as the empty page, so the footer does not jump when the saved list is read.
  if (!mounted) return <div aria-busy="true" style={{ minHeight: PAGE_MIN_HEIGHT }} />;

  return (
    <div
      style={{
        maxWidth: 1200,
        margin: "0 auto",
        padding: "40px 24px",
        minHeight: PAGE_MIN_HEIGHT,
      }}
    >
      <h1
        style={{
          fontFamily: "var(--font-heading), 'Libre Baskerville', Georgia, serif",
          fontSize: 28,
          fontWeight: 700,
          color: "#111111",
          marginBottom: 8,
        }}
      >
        My Wishlist
      </h1>
      <p style={{ fontSize: 13, color: "#888888", marginBottom: 32 }}>
        {items.length} item{items.length !== 1 ? "s" : ""}
        {" · "}
        Saved on this device
        {typeof document !== "undefined" ? " (syncs when you are signed in)" : ""}
      </p>

      {items.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ marginBottom: 12 }}>
            <EmptyArt variant="wishlist" size={170} />
          </div>
          <p style={{ fontSize: 16, color: "#888888", marginBottom: 24 }}>Your wishlist is empty</p>
          <Link
            href="/shop"
            style={{
              display: "inline-block",
              padding: "12px 32px",
              background: "#111111",
              color: "#FFFFFF",
              textDecoration: "none",
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              borderRadius: 4,
            }}
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {items.map((item) => (
            <div
              key={item.id}
              style={{
                display: "flex",
                gap: 16,
                padding: 16,
                border: "1px solid #E5E5E5",
                borderRadius: 8,
                alignItems: "center",
              }}
            >
              {item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  {...thumbImgProps(item.image)}
                  alt={item.name || ""}
                  style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 6 }}
                />
              ) : (
                <div style={{ width: 72, height: 72, background: "#F3F3F3", borderRadius: 6 }} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <Link
                  href={item.slug ? `/${item.slug}` : "/shop"}
                  style={{ fontWeight: 600, color: "#111", textDecoration: "none" }}
                >
                  {item.name || "Product"}
                </Link>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: "#555" }}>
                  {formatPrice(item.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#C41E1E",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
