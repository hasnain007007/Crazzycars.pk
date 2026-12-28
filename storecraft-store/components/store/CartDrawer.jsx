"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useCart } from "@/context/CartContext";
import { useCheckoutMessages, usePakistaniPaymentMethods, useStorePayment } from "@/context/StoreSettingsContext";
import { formatPrice } from "@/lib/currency";
import { productPath } from "@/lib/productPath";
import {
  shippingAdvanceBannerEn,
  shippingAdvanceBannerUr,
  shippingAdvanceCollapsedEn,
} from "@/lib/storePolicyCopy";
import { cartHasBulkyItem, shippingFloorPKR } from "@/lib/shippingTier";
import {
  authCustomerContact,
  readCheckoutDraft,
  writeCheckoutDraft,
} from "@/lib/checkoutDraft";
import { flushCartSyncOnUnload, syncCartToServer } from "@/lib/cartSyncClient";
import { useCustomer } from "@/lib/customerAuth";
import { normalizeWhatsAppPhone } from "@/lib/pkPhone";
import { readPendingCoupon, validateCoupon, writePendingCoupon } from "@/lib/pendingCoupon";
import { EmptyArt } from "@/components/store/EmptyArt";
import { thumbImgProps } from "@/lib/thumbImg";
import { CartReminderPrompt } from "@/components/store/CartReminderPrompt";
import { CartSaveBar } from "@/components/store/CartSaveBar";
import { RollingPrice } from "@/components/store/RollingPrice";
import { computeAdvancePaymentDiscount } from "@/lib/freeDelivery";
import { isBodyKitProduct } from "@/lib/codEligibility";
import { offeredPrepaidMethod } from "@/lib/pakistaniPaymentMethods";
import { addOnsKey } from "@/lib/addOnPricing";

function lineKey(x) {
  const m = x?.customMeasurements && typeof x.customMeasurements === "object" ? x.customMeasurements : {};
  const mk = Object.keys(m)
    .sort()
    .map((k) => `${k}:${m[k]}`)
    .join("|");
  return `${x.productId}::${x.variationLabel || ""}::${mk}::${addOnsKey(x.selectedAddOns)}`;
}

const qtyBtnStyle = {
  width: 44,
  height: 44,
  minWidth: 44,
  minHeight: 44,
  border: "1px solid #E5E5E5",
  borderRadius: 8,
  background: "#FFFFFF",
  cursor: "pointer",
  fontSize: 18,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#111111",
};

export function CartDrawer() {
  const { items, open, setOpen, subtotal, removeItem, updateQuantity, replaceItems, checkoutUrl } = useCart();
  const storePayment = useStorePayment();
  const paymentMethods = usePakistaniPaymentMethods();
  /** The lines just removed and where they were, for "Undo". */
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(0);
  const { customer: authCustomer } = useCustomer();
  const checkoutMessages = useCheckoutMessages();
  const emptyMsg = checkoutMessages.cartEmptyMessage || "Your cart is empty";
  const [openMeasurements, setOpenMeasurements] = useState({});
  const [codOpen, setCodOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promo, setPromo] = useState({ valid: false, discount: 0, message: "" });
  const [promoBusy, setPromoBusy] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const codPanelId = useId();
  const hasBulky = cartHasBulkyItem(items);
  const unitCount = items.reduce((n, it) => n + Math.max(1, Number(it.quantity) || 1), 0);
  const estimatedShipping = items.length > 0 ? shippingFloorPKR(hasBulky) : 0;
  const authCustomerId = String(authCustomer?._id || authCustomer?.id || "").trim();

  useEffect(() => {
    if (!open) return;
    const draft = readCheckoutDraft();
    const auth = authCustomerContact(authCustomer);
    const name =
      String(leadName || "").trim() ||
      draft.name ||
      auth?.customer?.name ||
      "";
    const phone =
      String(leadPhone || "").trim() ||
      draft.phone ||
      auth?.customer?.phone ||
      "";
    if (name) setLeadName((prev) => prev || name);
    if (phone) setLeadPhone((prev) => prev || phone);

    // Push whatever the browser already knows (draft / account) as soon as drawer opens.
    if (!items.length) return;
    if (!name && !phone && !auth?.customer?.email && !authCustomerId) return;
    const merged = writeCheckoutDraft({
      name,
      phone,
      email: auth?.customer?.email || draft.email,
      street: auth?.shippingAddress?.street || draft.street,
      city: auth?.shippingAddress?.city || draft.city,
      state: auth?.shippingAddress?.state || draft.state,
      country: auth?.shippingAddress?.country || draft.country,
    });
    syncCartToServer({
      items,
      customer: {
        name: merged.name,
        phone: merged.phone,
        email: merged.email,
      },
      shippingAddress: {
        name: merged.name,
        phone: merged.phone,
        email: merged.email,
        street: merged.street,
        street2: merged.street2,
        area: merged.area,
        city: merged.city,
        state: merged.state,
        zip: merged.zip,
        country: merged.country,
      },
      path: typeof window !== "undefined" ? window.location.pathname : "/cart",
      includeDraft: true,
      checkoutStage: "cart",
      customerId: authCustomerId || auth?.customerId || undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate once per open / auth change
  }, [open, authCustomer, authCustomerId, items.length]);

  useEffect(() => {
    if (!items.length) return;
    const name = String(leadName || "").trim();
    const phone = String(leadPhone || "").trim();

    const flush = (unload = false) => {
      if (!name && !phone && !unload) return;
      const draft = writeCheckoutDraft({ name, phone });
      const auth = authCustomerContact(authCustomer);
      const payload = {
        items,
        customer: {
          name: draft.name || auth?.customer?.name || "",
          phone: draft.phone || auth?.customer?.phone || "",
          email: draft.email || auth?.customer?.email || "",
        },
        shippingAddress: {
          name: draft.name || auth?.shippingAddress?.name || "",
          phone: draft.phone || auth?.shippingAddress?.phone || "",
          email: draft.email || auth?.shippingAddress?.email || "",
          street: draft.street || auth?.shippingAddress?.street || "",
          street2: draft.street2 || auth?.shippingAddress?.street2 || "",
          area: draft.area || auth?.shippingAddress?.area || "",
          city: draft.city || auth?.shippingAddress?.city || "",
          state: draft.state || auth?.shippingAddress?.state || "",
          zip: draft.zip || auth?.shippingAddress?.zip || "",
          country: draft.country || auth?.shippingAddress?.country || "Pakistan",
        },
        path: typeof window !== "undefined" ? window.location.pathname : "/cart",
        includeDraft: true,
        checkoutStage: "cart",
        customerId: authCustomerId || auth?.customerId || undefined,
      };
      if (unload) flushCartSyncOnUnload(payload);
      else syncCartToServer(payload);
    };

    const t = setTimeout(() => flush(false), 600);
    const onHide = () => flush(true);
    const onVis = () => {
      if (document.visibilityState === "hidden") onHide();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [leadName, leadPhone, items, authCustomerId, authCustomer]);

  /** Never stops the shopper: checkout asks for the number anyway. A number typed here is saved
      first, so an unfinished order can still be followed up. */
  function goToCheckout() {
    const phone = String(leadPhone || "").trim();
    const parsed = normalizeWhatsAppPhone(phone);
    // Force a sync before navigating so the session has contact for admin recovery.
    const name = String(leadName || "").trim();
    const draft = writeCheckoutDraft({ name, phone: (parsed.ok && parsed.normalized) || phone });
    const auth = authCustomerContact(authCustomer);
    syncCartToServer({
      items,
      customer: {
        name: draft.name,
        phone: draft.phone,
        email: draft.email || auth?.customer?.email || "",
      },
      shippingAddress: {
        name: draft.name,
        phone: draft.phone,
        email: draft.email || auth?.shippingAddress?.email || "",
        street: draft.street || auth?.shippingAddress?.street || "",
        city: draft.city || auth?.shippingAddress?.city || "",
        state: draft.state || auth?.shippingAddress?.state || "",
        country: draft.country || auth?.shippingAddress?.country || "Pakistan",
      },
      path: typeof window !== "undefined" ? window.location.pathname : "/cart",
      includeDraft: true,
      checkoutStage: "cart",
      customerId: authCustomerId || auth?.customerId || undefined,
    });
    setOpen(false);
  }
  const promoDiscount = promo.valid ? Math.min(Number(promo.discount) || 0, Number(subtotal) || 0) : 0;
  const estimatedTotal =
    Math.round((Number(subtotal) - promoDiscount + Number(estimatedShipping || 0)) * 100) / 100;

  // Exactly the checkout rule: nothing with a body kit in the cart, when the discount is off in Settings,
  // or when checkout has no pay-in-full method switched on.
  const prepaidSaving = computeAdvancePaymentDiscount({
    amountAfterCoupon: Math.max(0, Number(subtotal) - promoDiscount),
    paymentMethod: offeredPrepaidMethod(paymentMethods),
    storePayment,
    hasBodyKit: items.some((item) => item?.isBodyKit || isBodyKitProduct(item)),
  }).discount;

  /** The line slides out and the others close the gap; then it really goes, and can come back for a few seconds. */
  function removeWithUndo(itemId, li) {
    if (li?.dataset.leaving) return;
    const gone = items.map((item, at) => ({ item, at })).filter(({ item, at }) => String(item._id || item.id || at) === String(itemId));
    const remove = () => {
      removeItem(itemId);
      window.clearTimeout(undoTimer.current);
      if (!gone.length || gone.some(({ item }) => item.source === "shopify")) return;
      setUndo({ gone, id: Date.now() });
      undoTimer.current = window.setTimeout(() => setUndo(null), 6000);
    };
    if (!li || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      remove();
      return;
    }
    li.dataset.leaving = "1";
    li.style.overflow = "hidden";
    const h = `${li.offsetHeight}px`;
    li.animate(
      [
        { translate: "0 0", opacity: 1, height: h },
        { translate: "45% 0", opacity: 0, height: h, offset: 0.55 },
        { translate: "45% 0", opacity: 0, height: "0px", paddingBottom: "0px", marginTop: "0px" },
      ],
      { duration: 300, easing: "ease-in-out", fill: "forwards" }
    ).onfinish = remove;
  }

  function undoRemove() {
    if (!undo) return;
    window.clearTimeout(undoTimer.current);
    const next = [...items];
    for (const { item, at } of undo.gone) if (!next.some((x) => lineKey(x) === lineKey(item))) next.splice(Math.min(at, next.length), 0, item);
    replaceItems(next);
    setUndo(null);
  }

  async function applyPromo(code = promoCode) {
    const c = String(code || "").trim().toUpperCase();
    if (!c) {
      setPromo({ valid: false, discount: 0, message: "Enter a promo code." });
      return;
    }
    setPromoBusy(true);
    const r = await validateCoupon(c, { orderAmount: subtotal, items });
    setPromoBusy(false);
    setPromo(r);
    writePendingCoupon(r.valid ? c : "");
  }

  function removePromo() {
    setPromoCode("");
    setPromo({ valid: false, discount: 0, message: "" });
    writePendingCoupon("");
  }

  // Code saved earlier in this tab: show it applied again, and re-check when the cart changes.
  useEffect(() => {
    if (!open) return;
    const saved = readPendingCoupon();
    if (!saved) return;
    setPromoCode(saved);
    setPromoOpen(true);
    let cancelled = false;
    validateCoupon(saved, { orderAmount: subtotal, items }).then((r) => {
      if (cancelled) return;
      setPromo(r);
      if (!r.valid) writePendingCoupon("");
    });
    return () => {
      cancelled = true;
    };
  }, [open, subtotal, items]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) {
      setCodOpen(false);
      setPromoOpen(false);
      setUndo(null);
    }
  }, [open]);

  if (!open) return null;

  const checkoutHref = checkoutUrl || "/checkout";

  return (
    <>
      <button
        type="button"
        className="cart-overlay fixed inset-0 border-0 p-0"
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.5)",
          zIndex: 9998,
        }}
        aria-label="Close cart"
        onClick={() => setOpen(false)}
      />
      <aside
        className="cart-panel cart-drawer fixed top-0 right-0 flex h-[100dvh] w-full max-w-none flex-col bg-[#FFFFFF] shadow-2xl md:max-w-md"
        style={{ borderLeft: "1px solid #E5E5E5", zIndex: 9999 }}
        aria-label="Shopping cart"
      >
        {/* 1. Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-4 py-2 sm:px-5">
          <h2 className="text-lg font-semibold text-[var(--text)]">
            Your Cart{" "}
            <span className="ml-1 rounded-full bg-black px-2 py-0.5 text-xs text-white">
              {unitCount}
            </span>
          </h2>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
            aria-label="Close cart"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>

        {/* 2. Scrollable items (≥60% via flex-1 min-h-0) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
          {!items.length ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center">
              <EmptyArt variant="cart" size={150} />
              <p className="mt-2 text-lg font-semibold text-[#111111]">{emptyMsg}</p>
              <p className="text-sm text-[#4B5563]">Discover our products</p>
              <Link
                href="/shop"
                onClick={() => setOpen(false)}
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-white"
              >
                Start Shopping →
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {(items || []).map((item, index) => {
                const itemId = item._id || item.id || index;
                const price = Number(item.price ?? item.pricing?.regularPrice ?? 0) || 0;
                const imageUrl =
                  item.image ||
                  (Array.isArray(item.images) ? item.images[0] : null) ||
                  item.media?.images?.[0]?.url ||
                  null;
                const qty = Number(item.quantity) || 1;
                return (
                  <li key={itemId} className="flex gap-3 border-b border-zinc-100 pb-4">
                    <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          {...thumbImgProps(imageUrl)}
                          alt=""
                          width={72}
                          height={72}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={productPath(item)}
                          className="line-clamp-2 font-medium text-zinc-900 hover:underline"
                          onClick={() => setOpen(false)}
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={(e) => removeWithUndo(itemId, e.currentTarget.closest("li"))}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-red-500 hover:bg-red-50"
                          title="Remove item"
                          aria-label={`Remove ${item.name || "item"}`}
                        >
                          ×
                        </button>
                      </div>
                      {item.variationLabel ? (
                        <p className="text-xs text-zinc-500">{item.variationLabel}</p>
                      ) : null}
                      {Array.isArray(item.selectedAddOns) && item.selectedAddOns.length ? (
                        <p className="text-xs text-zinc-500">+ {item.selectedAddOns.map((x) => x.name).join(", ")}</p>
                      ) : null}
                      {item.customMeasurements && Object.keys(item.customMeasurements).length ? (
                        <div className="mt-1 text-xs text-blue-700">
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 font-medium">
                            Custom size
                          </span>{" "}
                          <button
                            type="button"
                            className="min-h-11 px-1 font-medium underline"
                            onClick={() =>
                              setOpenMeasurements((prev) => ({
                                ...prev,
                                [lineKey(item)]: !prev[lineKey(item)],
                              }))
                            }
                          >
                            {openMeasurements[lineKey(item)] ? "Hide" : "View"}
                          </button>
                          {openMeasurements[lineKey(item)] ? (
                            <div className="mt-2 rounded-lg border border-blue-100 bg-blue-50 p-2 text-[11px] text-blue-900">
                              {Object.entries(item.customMeasurements).map(([field, value]) => (
                                <div key={field} className="flex justify-between gap-2">
                                  <span>{field}</span>
                                  <span className="font-medium">{value}</span>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              if (qty <= 1) removeWithUndo(itemId, e.currentTarget.closest("li"));
                              else updateQuantity(itemId, qty - 1);
                            }}
                            style={qtyBtnStyle}
                            aria-label="Decrease quantity"
                          >
                            −
                          </button>
                          <span
                            className="min-w-[32px] text-center text-sm font-semibold text-[#111111]"
                            aria-live="polite"
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(itemId, qty + 1)}
                            style={qtyBtnStyle}
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>
                        <p className="price text-sm font-semibold text-zinc-800">
                          {formatPrice(price * qty)}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {undo ? (
          <div key={undo.id} className="cart-undo" role="status">
            <span>
              Removed <b>{undo.gone[0].item.name}</b>
            </span>
            <button type="button" onClick={undoRemove}>
              Undo
            </button>
          </div>
        ) : null}

        {/* Compact chrome ≤ ~35% viewport: COD + promo + summary + sticky CTAs */}
        {items.length > 0 ? (
          <div className="cart-drawer__chrome flex shrink-0 flex-col border-t border-[var(--border)] bg-white">
            {/* COD + promo capped so items keep ≥60%; summary + CTAs stay pinned */}
            <div
              className={`space-y-1.5 overflow-y-auto overscroll-contain px-4 pt-2 sm:px-5 ${
                codOpen ? "max-h-[32dvh]" : "max-h-[16dvh]"
              }`}
            >
              {/* 3. Collapsed COD notice */}
              <div
                className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-left"
                role="note"
              >
                <div className="flex items-start gap-2">
                  <p className="m-0 min-w-0 flex-1 text-[13px] font-medium leading-snug text-amber-950">
                    {shippingAdvanceCollapsedEn()}
                  </p>
                  <button
                    type="button"
                    className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-md px-2 text-[13px] font-semibold text-amber-950 underline underline-offset-2"
                    aria-expanded={codOpen}
                    aria-controls={codPanelId}
                    onClick={() => setCodOpen((v) => !v)}
                  >
                    {codOpen ? "Hide" : "Details"}
                  </button>
                </div>
                {codOpen ? (
                  <div id={codPanelId} className="mt-2 border-t border-amber-200/80 pt-2">
                    <p className="m-0 text-[13px] font-medium leading-snug text-amber-950 sm:text-sm">
                      {shippingAdvanceBannerEn()}
                    </p>
                    <p
                      className="mt-1.5 mb-0 text-[12px] leading-snug text-amber-900/90 sm:text-[13px]"
                      lang="ur"
                      dir="rtl"
                    >
                      {shippingAdvanceBannerUr()}
                    </p>
                  </div>
                ) : null}
              </div>


              {/* 4. Promo collapsed by default */}
              {!promoOpen ? (
                <button
                  type="button"
                  className="flex w-full items-center py-1 text-left text-sm font-semibold text-[#111111] underline underline-offset-2"
                  onClick={() => setPromoOpen(true)}
                >
                  Have a promo code?
                </button>
              ) : (
                <div>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      applyPromo();
                    }}
                  >
                    <input name="promoCode"
                      type="text"
                      value={promoCode}
                      onChange={(e) => {
                        setPromoCode(e.target.value.toUpperCase());
                        if (promo.message) setPromo({ valid: false, discount: 0, message: "" });
                      }}
                      placeholder="Enter promo code"
                      autoCapitalize="characters"
                      autoComplete="off"
                      aria-label="Promo code"
                      className="h-10 min-h-10 flex-1 rounded-lg border border-[var(--border)] px-3 text-sm uppercase"
                    />
                    {promo.valid ? (
                      <button
                        type="button"
                        onClick={removePromo}
                        className="h-10 min-h-10 rounded-lg border border-[var(--border)] px-3 text-sm font-medium"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={promoBusy}
                        className="h-10 min-h-10 rounded-lg border border-[var(--border)] px-3 text-sm font-medium disabled:opacity-60"
                      >
                        {promoBusy ? "…" : "Apply"}
                      </button>
                    )}
                  </form>
                  {promo.message ? (
                    <p
                      role="status"
                      className={`m-0 mt-1 text-xs font-medium ${promo.valid ? "text-green-700" : "text-[#C41E1E]"}`}
                    >
                      {promo.message}
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            {/* Offer a phone reminder (only where the browser supports it). Kept outside the capped box above so it is never cut off. */}
            <CartReminderPrompt hasItems={items.length > 0} className="mx-4 my-1.5 sm:mx-5" />

            {/* 5–6. Pinned summary + sticky CTAs */}
            <div
              className="shrink-0 border-t border-zinc-100 px-4 pt-1.5 sm:px-5"
              style={{ paddingBottom: "calc(0.375rem + env(safe-area-inset-bottom, 0px))" }}
            >
              <div className="space-y-0.5 pb-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-600">Subtotal ({unitCount} {unitCount === 1 ? "item" : "items"})</span>
                  <span className="price font-semibold text-zinc-900"><RollingPrice value={subtotal} /></span>
                </div>
                {promoDiscount > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Promo ({promoCode})</span>
                    <span className="price font-semibold text-green-700">−{formatPrice(promoDiscount)}</span>
                  </div>
                ) : null}
                {estimatedShipping > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Delivery (est.)</span>
                    <span className="price font-semibold text-zinc-900">
                      {formatPrice(estimatedShipping)}
                    </span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between">
                  <span className="text-base font-semibold">Total</span>
                  <span className="price text-lg font-bold"><RollingPrice value={estimatedTotal} /></span>
                </div>
                {prepaidSaving >= 1 ? <CartSaveBar amount={Math.round(prepaidSaving)} /> : null}
                {estimatedShipping > 0 ? (
                  <p className="cart-drawer__fine m-0 text-[11px] leading-snug text-zinc-500">
                    Final delivery confirmed at checkout.
                  </p>
                ) : null}
              </div>
              <label className="mb-2 block">
                <span className="mb-1 block text-xs font-medium text-zinc-600">
                  WhatsApp number (optional), so we can help if you get stuck
                </span>
                <input name="leadPhone"
                  type="tel"
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="03XX XXXXXXX"
                  autoComplete="tel"
                  inputMode="tel"
                  className="h-10 w-full rounded-lg border border-[var(--border)] px-3 text-sm"
                />
              </label>
              {checkoutUrl ? (
                <a
                  href={checkoutHref}
                  onClick={goToCheckout}
                  className="flex h-12 min-h-12 w-full items-center justify-center rounded-xl text-center text-base font-semibold transition hover:opacity-90"
                  style={{ background: "#111111", color: "#FFFFFF" }}
                >
                  Checkout
                </a>
              ) : (
                <Link
                  href={checkoutHref}
                  onClick={goToCheckout}
                  className="flex h-12 min-h-12 w-full items-center justify-center rounded-xl text-center text-base font-semibold transition hover:opacity-90"
                  style={{ background: "#111111", color: "#FFFFFF" }}
                >
                  Checkout
                </Link>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mt-0.5 flex w-full items-center justify-center py-1.5 text-center text-sm font-semibold text-[#111111] underline underline-offset-2"
              >
                Continue shopping
              </button>
            </div>
          </div>
        ) : (
          <div className="shrink-0 border-t border-[var(--border)] px-4 py-3 sm:px-5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex min-h-11 w-full items-center justify-center text-center text-sm font-semibold text-[#111111] underline underline-offset-2"
            >
              Continue shopping
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
