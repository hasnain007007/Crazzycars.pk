"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { formatAdminPrice } from "@/lib/currency";
import { getAbandonedCartWhatsAppMessage } from "@/lib/abandonedCart";
import { openWhatsApp } from "@/components/orders/OrderWhatsAppButton";
import { normalizeWhatsAppPhone } from "@/lib/pkPhone";

/**
 * Free "WhatsApp queue" (no paid API): walks staff through every abandoned cart that has a
 * phone and hasn't been messaged — one tap opens WhatsApp with the ready message, logs it,
 * and jumps to the next customer. WhatsApp only allows a website to OPEN a message; the
 * final Send tap in WhatsApp is always the owner's (that's what keeps it free).
 */
export function WhatsAppQueueButton({ count, waSettings, onLogged }) {
  const [open, setOpen] = useState(false);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [sent, setSent] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: "abandoned", contact: "to_follow_up", sort: "priority", limit: "50" });
      const res = await fetch(`/api/abandoned-carts?${params}`, { credentials: "include" });
      const json = await res.json();
      const list = (json.carts || []).filter((c) =>
        normalizeWhatsAppPhone(String(c.customer?.phone || c.shippingAddress?.phone || "")).ok
      );
      setQueue(list);
      setIdx(0);
      setSent(0);
    } catch {
      toast.error("Could not load the queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadQueue();
  }, [open, loadQueue]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const cart = queue[idx] || null;
  const phoneRaw = String(cart?.customer?.phone || cart?.shippingAddress?.phone || "");
  const wa = normalizeWhatsAppPhone(phoneRaw);
  const message = cart ? getAbandonedCartWhatsAppMessage({ ...cart, customer: { ...(cart.customer || {}), phone: wa.normalized || phoneRaw } }, waSettings || {}) : "";
  const name = String(cart?.customer?.name || cart?.shippingAddress?.name || "").trim();

  async function sendCurrent() {
    if (!cart || !wa.ok) return;
    const ok = openWhatsApp(wa.waDigits || wa.normalized, message);
    if (!ok) return;
    try {
      const res = await fetch("/api/abandoned-carts", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cart.id, action: "log-whatsapp" }),
      });
      const json = await res.json().catch(() => ({}));
      if (json?.cart) onLogged?.(json.cart);
    } catch {
      /* logging failure shouldn't block the queue */
    }
    setSent((n) => n + 1);
    setIdx((i) => i + 1);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1fbe5b]"
        title="Message every cart with a phone, one tap each — free"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" />
        </svg>
        WhatsApp queue{count ? ` (${count})` : ""}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="WhatsApp queue"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                WhatsApp queue
                {queue.length ? (
                  <span className="ml-2 text-xs font-semibold text-slate-500">
                    {Math.min(idx + 1, queue.length)} of {queue.length}
                  </span>
                ) : null}
              </h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded border border-slate-200 px-2 py-0.5 text-xs dark:border-slate-600">
                Close
              </button>
            </div>

            {queue.length ? (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-[#25D366] transition-all" style={{ width: `${Math.round((Math.min(idx, queue.length) / queue.length) * 100)}%` }} />
              </div>
            ) : null}

            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
            ) : !queue.length ? (
              <p className="py-10 text-center text-sm text-slate-500">Nobody waiting — every cart with a phone has been messaged ✓</p>
            ) : !cart ? (
              <div className="py-8 text-center">
                <p className="text-3xl" aria-hidden="true">🎉</p>
                <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">Queue done</p>
                <p className="text-xs text-slate-500">
                  {sent} customer{sent === 1 ? "" : "s"} messaged. Replies arrive in your WhatsApp.
                </p>
              </div>
            ) : (
              <>
                <div className="mt-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{name || "Customer"}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {wa.normalized || phoneRaw}
                    {cart.shippingAddress?.city ? ` · ${cart.shippingAddress.city}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {(cart.items || [])[0]?.name || "—"}
                    {(cart.items || []).length > 1 ? ` + ${cart.items.length - 1} more` : ""} ·{" "}
                    <b>{formatAdminPrice(cart.subtotal || 0)}</b>
                  </p>
                </div>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Message</p>
                <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {message}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={sendCurrent}
                    className="flex-1 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white hover:bg-[#1fbe5b]"
                    autoFocus
                  >
                    Send on WhatsApp → next
                  </button>
                  <button
                    type="button"
                    onClick={() => setIdx((i) => i + 1)}
                    className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300"
                  >
                    Skip
                  </button>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  WhatsApp opens with the message ready — press Send there, then come back for the next customer.
                </p>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
