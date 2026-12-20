"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cartLinesAdd, cartLinesRemove, cartLinesUpdate, getCart } from "@/lib/shopifyCartClient";
import { isBodyKitProduct, productAllowsCod } from "@/lib/codEligibility";
import { productIsBulkyForShipping } from "@/lib/bulkyShipping";
import { resolveProductContentId, trackAddToCart } from "@/lib/metaPixel";
import { flushCartSyncOnUnload, syncCartToServer } from "@/lib/cartSyncClient";
import { authCustomerContact, seedCheckoutDraftFromAuth } from "@/lib/checkoutDraft";
import { useCustomer } from "@/lib/customerAuth";
import { addOnsKey } from "@/lib/addOnPricing";

const STORAGE_KEY = "cart_items";
const LEGACY_STORAGE_KEY = "sialkot_store_cart_v1";
function normalizeMeasurements(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || "").trim();
    const value = String(v || "").trim();
    if (!key || !value) continue;
    out[key] = value;
  }
  return out;
}

function measurementKey(raw) {
  const m = normalizeMeasurements(raw);
  const pairs = Object.keys(m)
    .sort()
    .map((k) => `${k}:${m[k]}`);
  return pairs.join("|");
}


function loadCart() {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    const parsed = JSON.parse(raw || legacy || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

const CartContext = createContext(null);

function getItemId(item) {
  return String(item?._id || item?.id || item?.itemId || item?.productId || "");
}

function lineKey(item) {
  const variantId = String(item?.variantId || "").trim();
  return `${getItemId(item)}::${variantId}::${item?.variationLabel || ""}::${measurementKey(item?.customMeasurements)}`;
}

/** Line id: the product id, plus the add-on choice so "with Safe Box" is changed or removed on its own. */
function lineIdFor(productId, selectedAddOns) {
  const extras = addOnsKey(selectedAddOns);
  return extras ? `${productId}~${extras}` : productId;
}

function computeRequiresVariant(row) {
  if (typeof row.requiresVariant === "boolean") return row.requiresVariant;
  const sv = row.simpleVariations;
  const hasSimple = Array.isArray(sv) && sv.some((v) => v?.enabled && (v.tags?.length || 0) > 0);
  const vc = row.variationCombinations;
  const multiCombo = Array.isArray(vc) && vc.length > 1;
  return Boolean(hasSimple || multiCombo);
}

export function CartProvider({ children, shopifyEnabled = false }) {
  const { customer: authCustomer } = useCustomer();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState("");
  const [shopifyActive, setShopifyActive] = useState(false);
  const [cartReady, setCartReady] = useState(false);

  // Seed local draft from account so abandoned-cart sync gets real name/phone/email/address.
  useEffect(() => {
    if (!authCustomer) return;
    seedCheckoutDraftFromAuth(authCustomer);
  }, [authCustomer]);

  useEffect(() => {
    // Hydrate cart from localStorage after mount (avoid SSR/client cart mismatch).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional one-time browser read
    setItems(loadCart());
    setCartReady(true);
  }, []);

  useEffect(() => {
    // Skip Server Action POST when Shopify Storefront is not configured.
    // Calling getCart() anyway used to throw → POST / 500 on every page load.
    if (!shopifyEnabled) return undefined;
    let cancelled = false;
    getCart()
      .then((cart) => {
        if (cancelled || !cart) return;
        setItems(cart.lines);
        setCheckoutUrl(cart.checkoutUrl || "");
        setShopifyActive(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [shopifyEnabled]);

  useEffect(() => {
    saveCart(items);
  }, [items]);

  // Debounced server sync for abandoned-cart recovery (+ unload flush).
  // Always merge checkout draft + logged-in profile from the browser — not items-only.
  const syncTimer = useRef(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const authRef = useRef(authCustomer);
  authRef.current = authCustomer;
  useEffect(() => {
    if (!cartReady) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);

    const buildOpts = (list) => {
      const contact = authCustomerContact(authRef.current);
      return {
        items: list,
        checkoutStage: list.length > 0 ? "cart" : "browsing",
        includeDraft: true,
        customerId: contact?.customerId,
        customer: contact?.customer,
        shippingAddress: contact?.shippingAddress,
      };
    };

    syncTimer.current = setTimeout(() => {
      syncCartToServer(buildOpts(items));
    }, 1200);
    const onHide = () => {
      flushCartSyncOnUnload(buildOpts(itemsRef.current || []));
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") onHide();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (syncTimer.current) clearTimeout(syncTimer.current);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [items, cartReady, authCustomer]);

  const replaceItems = useCallback((nextItems) => {
    setItems(Array.isArray(nextItems) ? nextItems : []);
  }, []);

  const addItem = useCallback(async (productOrRow, quantityArg = 1) => {
    const row = productOrRow || {};
    const normalizedQty = Math.max(1, Math.min(99, Number(row.quantity ?? quantityArg) || 1));
    const unit = Number(row.unitPrice ?? row.price) || 0;
    const contentId = resolveProductContentId(row);
    const openCart = row.openCart !== false;

    const fireAddToCart = () => {
      if (!contentId) return;
      trackAddToCart({
        contentIds: [contentId],
        value: unit * normalizedQty,
        quantity: normalizedQty,
      });
    };

    if (row.source === "shopify" && (row.merchandiseId || row.variantId)) {
      try {
        const cart = await cartLinesAdd(row.merchandiseId || row.variantId, normalizedQty);
        setItems(cart.lines);
        setCheckoutUrl(cart.checkoutUrl || "");
        setShopifyActive(true);
        if (openCart) setOpen(true);
        fireAddToCart();
        return;
      } catch {
        // Continue into the local cart flow if Shopify credentials are unavailable.
      }
    }
    const productId = String(row.productId || getItemId(row) || "");
    if (!productId) return;
    const addOns = Array.isArray(row.selectedAddOns) && row.selectedAddOns.length ? row.selectedAddOns : undefined;
    const itemId = lineIdFor(productId, addOns);
    // The product flies into the cart icon (microMotion.js) and the drawer opens as it lands.
    // Only when the drawer is wanted: "Buy now" goes straight to checkout and must never wait.
    const flight = { image: row.image || "", wait: 0 };
    // From a product card (notify) the shopper stays on the page and sees AddedBar instead of the cart.
    const notify = row.notify === true && typeof window !== "undefined";
    if ((openCart || notify) && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("cart-item-fly", { detail: flight }));
    }
    setItems((prev) => {
      const i = prev.findIndex((x) => lineKey(x) === `${itemId}::${String(row.variantId || "").trim()}::${row.variationLabel || ""}::${measurementKey(row.customMeasurements)}`);
      let next;
      if (i >= 0) {
        next = [...prev];
        next[i] = {
          ...next[i],
          quantity: Math.min(99, (next[i].quantity || 0) + normalizedQty),
          unitPrice: Number(next[i].unitPrice ?? next[i].price) || 0,
          price: Number(next[i].price) || 0,
        };
      } else {
        next = [
          ...prev,
          {
            _id: itemId,
            id: itemId,
            itemId,
            productId,
            slug: row.slug,
            name: row.name,
            image: row.image || "",
            price: Number(row.price) || 0,
            unitPrice: Number(row.unitPrice ?? row.price) || 0,
            variantId: String(row.variantId || "").trim(),
            quantity: normalizedQty,
            variationLabel: row.variationLabel || "",
            selectedVariation: row.selectedVariation || null,
            matchedCombination: row.matchedCombination || null,
            selectedOptions: Array.isArray(row.selectedOptions) ? row.selectedOptions : null,
            selectedAddOns: addOns,
            simpleVariations: Array.isArray(row.simpleVariations) ? row.simpleVariations : [],
            variationCombinations: Array.isArray(row.variationCombinations) ? row.variationCombinations : [],
            requiresVariant: computeRequiresVariant(row),
            calculatedWeight: Number(row.calculatedWeight) || 0,
            shippingPriceSurcharge: Number(row.shippingPriceSurcharge) || 0,
            estimatedShipping: Number(row.estimatedShipping) || 0,
            estimatedShippingRates: Array.isArray(row.estimatedShippingRates) ? row.estimatedShippingRates : [],
            customMeasurements: normalizeMeasurements(row.customMeasurements),
            categoryIds: Array.isArray(row.categoryIds)
              ? row.categoryIds.map((c) => String(c || "").trim()).filter(Boolean)
              : Array.isArray(row.categories)
                ? row.categories
                    .map((c) => String(c?._id || c?.id || c || "").trim())
                    .filter(Boolean)
                : [],
            articleNo: row.articleNo || "",
            sku: row.sku || "",
            codEnabled: productAllowsCod(row),
            isBulky: productIsBulkyForShipping(row),
            isBodyKit: isBodyKitProduct(row),
            advancePercentRequired: Math.min(
              100,
              Math.max(0, Number(row.advancePercentRequired) || 0)
            ),
          },
        ];
      }
      if (typeof window !== "undefined") {
        const subtotal = Math.round(
          next.reduce((t, item) => t + (Number(item.price) || 0) * (Number(item.quantity) || 1), 0) * 100
        ) / 100;
        window.dispatchEvent(new CustomEvent("cart-item-added", { detail: { subtotal, flying: flight.wait > 0 } }));
      }
      return next;
    });
    if (notify && !openCart) {
      const detail = { name: row.name || "", image: row.image || "" };
      window.setTimeout(() => window.dispatchEvent(new CustomEvent("cart-added-note", { detail })), flight.wait);
    }
    if (openCart) {
      if (flight.wait > 0) window.setTimeout(() => setOpen(true), flight.wait);
      else setOpen(true);
    }
    fireAddToCart();
  }, []);

  const removeItem = useCallback(async (itemId) => {
    const target = String(itemId || "");
    const shopifyLine = items.find((item) => String(item.id) === target && item.source === "shopify");
    if (shopifyLine) {
      try {
        const cart = await cartLinesRemove(shopifyLine.id);
        setItems(cart.lines);
        setCheckoutUrl(cart.checkoutUrl || "");
        return;
      } catch {
        // Preserve a usable local cart if the remote cart cannot be updated.
      }
    }
    setItems((prev) => prev.filter((item) => getItemId(item) !== target));
  }, [items]);

  const updateQuantity = useCallback(async (itemId, newQuantity) => {
    const target = String(itemId || "");
    const q = Number(newQuantity) || 0;
    const shopifyLine = items.find((item) => String(item.id) === target && item.source === "shopify");
    if (shopifyLine) {
      try {
        if (q < 1) return removeItem(target);
        const cart = await cartLinesUpdate(shopifyLine.id, Math.min(99, q));
        setItems(cart.lines);
        setCheckoutUrl(cart.checkoutUrl || "");
        return;
      } catch {
        // Use existing local behavior as a safe fallback.
      }
    }
    if (q < 1) {
      removeItem(target);
      return;
    }
    setItems((prev) =>
      prev.map((item) => (getItemId(item) === target ? { ...item, quantity: Math.min(99, q) } : item))
    );
  }, [items, removeItem]);

  const increaseQuantity = useCallback((itemId) => {
    const target = String(itemId || "");
    setItems((prev) =>
      prev.map((item) =>
        getItemId(item) === target ? { ...item, quantity: Math.min(99, (Number(item.quantity) || 1) + 1) } : item
      )
    );
  }, []);

  const decreaseQuantity = useCallback((itemId) => {
    const target = String(itemId || "");
    setItems((prev) => {
      const item = prev.find((i) => getItemId(i) === target);
      if (!item) return prev;
      if ((Number(item.quantity) || 0) <= 1) {
        return prev.filter((i) => getItemId(i) !== target);
      }
      return prev.map((i) => (getItemId(i) === target ? { ...i, quantity: (Number(i.quantity) || 1) - 1 } : i));
    });
  }, []);

  const updateQty = useCallback((key, quantity) => {
    const q = Math.max(0, Math.min(99, parseInt(quantity, 10) || 0));
    setItems((prev) => {
      if (q <= 0) return prev.filter((x) => lineKey(x) !== key);
      return prev.map((x) => (lineKey(x) === key ? { ...x, quantity: q } : x));
    });
  }, []);

  const removeLine = useCallback((key) => {
    setItems((prev) => prev.filter((x) => lineKey(x) !== key));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const cartTotal = useMemo(() => {
    return Math.round(
      items.reduce((total, item) => {
        const price = Number(item.price ?? item.pricing?.regularPrice ?? 0) || 0;
        const qty = Number(item.quantity) || 1;
        return total + price * qty;
      }, 0) * 100
    ) / 100;
  }, [items]);

  const cartCount = useMemo(
    () => items.reduce((total, item) => total + (Number(item.quantity) || 1), 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      cartCount,
      cartTotal,
      count: cartCount,
      subtotal: cartTotal,
      checkoutUrl,
      shopifyActive,
      open,
      isOpen: open,
      setOpen,
      openCart: () => setOpen(true),
      closeCart: () => setOpen(false),
      toggleCart: () => setOpen((v) => !v),
      addItem,
      removeItem,
      updateQuantity,
      increaseQuantity,
      decreaseQuantity,
      updateQty,
      removeLine,
      clearCart,
      replaceItems,
      cartReady,
    }),
    [
      items,
      cartCount,
      cartTotal,
      checkoutUrl,
      shopifyActive,
      open,
      addItem,
      removeItem,
      updateQuantity,
      increaseQuantity,
      decreaseQuantity,
      updateQty,
      removeLine,
      clearCart,
      replaceItems,
      cartReady,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
