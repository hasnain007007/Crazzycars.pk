"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { formatAdminPrice } from "@/lib/currency";
import { getAbandonedCartWhatsAppMessage } from "@/lib/abandonedCart";
import { openWhatsApp } from "@/components/orders/OrderWhatsAppButton";
import { getAdminSettings } from "@/lib/adminSettingsCache";
import { AbandonedCartDetailModal } from "@/components/abandoned-carts/AbandonedCartDetailModal";
import { AbandonedCartContactModal } from "@/components/abandoned-carts/AbandonedCartContactModal";
import { BulkWhatsAppButton } from "@/components/abandoned-carts/BulkWhatsAppButton";
import { WhatsAppQueueButton } from "@/components/abandoned-carts/WhatsAppQueue";
import { normalizeWhatsAppPhone } from "@/lib/pkPhone";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";
import { thumbProps } from "@/lib/mediaThumb";

function formatWhen(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function timeAgo(d) {
  if (!d) return "—";
  const ms = Date.now() - new Date(d).getTime();
  if (!Number.isFinite(ms)) return "—";
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return formatWhen(d);
}

/** How far the shopper got — tells staff who is hottest to follow up. */
const STAGE_LABEL = {
  browsing: { label: "Browsing", tone: "bg-slate-100 text-slate-600" },
  cart: { label: "In cart", tone: "bg-sky-50 text-sky-700" },
  checkout_details: { label: "At checkout", tone: "bg-amber-50 text-amber-800" },
  checkout_payment: { label: "Payment step", tone: "bg-orange-50 text-orange-800" },
  checkout_confirm: { label: "Placing order", tone: "bg-rose-50 text-rose-700" },
};

function itemImageUrl(src) {
  const s = String(src || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  const base = (getStorefrontBaseUrl() || "https://crazzycars.pk").replace(/\/$/, "");
  return `${base}${s.startsWith("/") ? "" : "/"}${s}`;
}

const STATUS_TABS = [
  { key: "abandoned", label: "Abandoned" },
  { key: "active", label: "Active" },
  { key: "recovered", label: "Recovered" },
  { key: "dismissed", label: "Dismissed" },
  { key: "all", label: "All" },
];

export function AbandonedCartsPage() {
  const [status, setStatus] = useState("abandoned");
  const [q, setQ] = useState("");
  /** all | with_phone | missing — reachability filter for recovery work. */
  const [contactFilter, setContactFilter] = useState("all");
  /** priority = hot first (not messaged → has phone → reached checkout → recent) | recent */
  const [sort, setSort] = useState("priority");
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({
    active: 0,
    abandoned: 0,
    recovered: 0,
    dismissed: 0,
    abandonedValue: 0,
    withPhone: 0,
    missingContact: 0,
    toFollowUp: 0,
  });
  const [contactModal, setContactModal] = useState(null); // { mode, cart }
  const [settings, setSettings] = useState({
    enabled: true,
    abandonAfterMinutes: 60,
    maxEmailReminders: 2,
    reminderIntervalHours: 24,
    emailAbandonedCart: true,
  });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [waSettings, setWaSettings] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [viewCart, setViewCart] = useState(null);
  const [convertingId, setConvertingId] = useState(null);

  const load = useCallback(async (opts = {}) => {
    const silent = Boolean(opts.silent);
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams({
        status,
        page: String(page),
        limit: "20",
        sort,
      });
      if (q.trim()) params.set("q", q.trim());
      if (contactFilter && contactFilter !== "all") params.set("contact", contactFilter);
      const res = await fetch(`/api/abandoned-carts?${params}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to load");
        return;
      }
      setRows(json.carts || []);
      if (json.stats) setStats(json.stats);
      if (json.settings) setSettings((s) => ({ ...s, ...json.settings }));
      setTotalPages(json.totalPages || 1);
      setViewCart((prev) => {
        if (!prev) return null;
        const next = (json.carts || []).find((c) => c.id === prev.id);
        return next || prev;
      });
    } catch {
      toast.error("Network error");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [status, page, q, contactFilter, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    getAdminSettings()
      .then((s) => setWaSettings(s || {}))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!viewCart) return;
    const onKey = (e) => {
      if (e.key === "Escape") setViewCart(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewCart]);

  function mergeCartIntoUi(cart) {
    if (!cart?.id) return;
    setRows((prev) => prev.map((c) => (String(c.id) === String(cart.id) ? { ...c, ...cart } : c)));
    setViewCart((prev) =>
      prev && String(prev.id) === String(cart.id) ? { ...prev, ...cart } : prev
    );
  }

  async function patchAction(id, action, opts = {}) {
    const { silent = false, phone, email, name, street, city, state } = opts;
    try {
      const res = await fetch("/api/abandoned-carts", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          action,
          ...(phone != null ? { phone } : {}),
          ...(email != null ? { email } : {}),
          ...(name != null ? { name } : {}),
          ...(street != null ? { street } : {}),
          ...(city != null ? { city } : {}),
          ...(state != null ? { state } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Action failed");
        return null;
      }
      if (json.cart) mergeCartIntoUi(json.cart);
      if (action === "dismiss" || action === "reopen") {
        setViewCart(null);
        // Status filter may drop this row — soft reload keeps scroll (no Loading… flash).
        await load({ silent: true });
        toast.success("Updated");
      } else if (action === "log-whatsapp") {
        // Do not full-reload: Loading… replaces the table and jumps scroll to top.
        toast.success("WhatsApp opened");
      } else if (action === "set-contact") {
        if (!silent) toast.success("Contact saved");
      } else if (!silent) {
        await load({ silent: true });
        toast.success("Updated");
      }
      return json.cart || true;
    } catch {
      toast.error("Network error");
      return null;
    }
  }

  function openWhatsAppWithPhone(cart, phone) {
    const cartForMsg = {
      ...cart,
      customer: { ...(cart.customer || {}), phone },
    };
    const message = getAbandonedCartWhatsAppMessage(cartForMsg, waSettings || {});
    const ok = openWhatsApp(phone, message);
    if (!ok) {
      toast.error("Could not open WhatsApp");
      return;
    }
    void patchAction(cart.id, "log-whatsapp", { silent: true });
  }

  async function sendWhatsApp(cart, event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    const existing = String(cart?.customer?.phone || cart?.shippingAddress?.phone || "").trim();
    const wa = normalizeWhatsAppPhone(existing);
    if (wa.ok) {
      openWhatsAppWithPhone(cart, wa.waDigits || wa.normalized);
      return;
    }
    setContactModal({ mode: "whatsapp", cart });
  }

  async function postRecoveryEmail(id) {
    try {
      const res = await fetch(`/api/abandoned-carts/${id}/remind`, {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to send email");
        return;
      }
      toast.success("Recovery email sent");
      if (json.cart) mergeCartIntoUi(json.cart);
      else await load({ silent: true });
    } catch {
      toast.error("Network error");
    }
  }

  async function sendEmail(cartOrId) {
    const cart =
      typeof cartOrId === "object" && cartOrId
        ? cartOrId
        : rows.find((r) => r.id === cartOrId) || viewCart;
    const id = typeof cartOrId === "string" ? cartOrId : cart?.id;
    if (!id || !cart) return;
    const email = String(cart?.customer?.email || "").trim();
    if (!email || !email.includes("@") || email.startsWith("guest+")) {
      setContactModal({ mode: "email", cart });
      return;
    }
    await postRecoveryEmail(id);
  }

  async function executeConvert(cart, details) {
    const name = String(details.name || "").trim();
    const phone = String(details.phone || "").trim();
    const email = String(details.email || "").trim();
    const street = String(details.street || "").trim();
    const city = String(details.city || "").trim();
    const state = String(details.state || "").trim();

    await patchAction(cart.id, "set-contact", {
      silent: true,
      name,
      phone,
      email: email || undefined,
      street: street || undefined,
      city: city || undefined,
      state: state || undefined,
    });

    const ok = window.confirm(
      `Create a confirmed COD order for ${name} (${phone}) with ${(cart.items || []).length} item(s) totaling ${formatAdminPrice(cart.subtotal || 0)}?`
    );
    if (!ok) return;

    setConvertingId(cart.id);
    try {
      const res = await fetch(`/api/abandoned-carts/${cart.id}/convert`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email,
          street,
          city,
          state,
          shippingAddress: { name, phone, email, street, city, state, country: "Pakistan" },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Could not convert to order");
        return;
      }
      const orderNumber = json.order?.orderNumber || "";
      toast.success(
        json.alreadyConverted
          ? `Already converted to ${orderNumber}`
          : `Order ${orderNumber} created`
      );
      if (json.cart) setViewCart(json.cart);
      else setViewCart(null);
      load();
      if (orderNumber && !json.alreadyConverted) {
        window.setTimeout(() => {
          window.location.href = `/orders?q=${encodeURIComponent(orderNumber)}`;
        }, 600);
      }
    } catch {
      toast.error("Network error");
    } finally {
      setConvertingId(null);
    }
  }

  async function convertToOrder(cart) {
    if (!cart?.id) return;
    if (cart.convertedOrderNumber) {
      window.location.href = `/orders?q=${encodeURIComponent(cart.convertedOrderNumber)}`;
      return;
    }
    if (!(cart.items || []).length) {
      toast.error("This cart has no items");
      return;
    }

    const name = String(cart.customer?.name || "").trim();
    const phone = String(cart.customer?.phone || cart.shippingAddress?.phone || "").trim();
    const wa = normalizeWhatsAppPhone(phone);
    if (!name || !wa.ok) {
      setContactModal({ mode: "convert", cart });
      return;
    }
    await executeConvert(cart, {
      name,
      phone: wa.normalized,
      email: String(cart.customer?.email || "").trim(),
      street: String(cart.shippingAddress?.street || "").trim(),
      city: String(cart.shippingAddress?.city || "").trim(),
      state: String(cart.shippingAddress?.state || "").trim(),
    });
  }

  async function onContactModalSubmit(details) {
    const { mode, cart } = contactModal || {};
    if (!cart?.id) return;
    if (mode === "whatsapp") {
      const wa = normalizeWhatsAppPhone(details.phone);
      const saved = await patchAction(cart.id, "set-contact", {
        silent: true,
        name: details.name || undefined,
        phone: details.phone,
      });
      setContactModal(null);
      const dial = wa.waDigits || details.phone;
      const cartForWa =
        saved && typeof saved === "object"
          ? saved
          : {
              ...cart,
              customer: {
                ...(cart.customer || {}),
                name: details.name || cart.customer?.name,
                phone: wa.normalized || details.phone,
              },
            };
      openWhatsAppWithPhone(cartForWa, dial);
      return;
    }
    if (mode === "email") {
      await patchAction(cart.id, "set-contact", {
        silent: true,
        name: details.name || undefined,
        email: details.email,
        phone: details.phone || undefined,
      });
      setContactModal(null);
      await postRecoveryEmail(cart.id);
      return;
    }
    if (mode === "convert") {
      setContactModal(null);
      await executeConvert(cart, details);
      return;
    }
    // mode === "contact" — save only, keep detail open with refreshed cart
    await patchAction(cart.id, "set-contact", {
      name: details.name || undefined,
      phone: details.phone || undefined,
      email: details.email || undefined,
      street: details.street || undefined,
      city: details.city || undefined,
      state: details.state || undefined,
    });
    setContactModal(null);
  }

  async function saveSettings() {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/abandoned-carts", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Save failed");
        return;
      }
      toast.success("Settings saved");
    } catch {
      toast.error("Network error");
    } finally {
      setSavingSettings(false);
    }
  }

  const tabCount = {
    abandoned: stats.abandoned,
    active: stats.active,
    recovered: stats.recovered,
    dismissed: stats.dismissed,
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header — settings live behind a button so they never crowd the list */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">Abandoned carts</h1>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm dark:text-slate-400">
            Shoppers who added items but didn’t finish. Phone numbers are saved as they type them (cart & checkout).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <WhatsAppQueueButton
            count={stats.toFollowUp}
            waSettings={waSettings}
            onLogged={(cart) => {
              mergeCartIntoUi(cart);
              setStats((s) => ({ ...s, toFollowUp: Math.max(0, (s.toFollowUp || 0) - 1) }));
            }}
          />
          {/* Paid WhatsApp API sender — only appears if API keys are ever added on the server. */}
          <BulkWhatsAppButton onSent={() => load({ silent: true })} />
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            <span aria-hidden="true">⚙</span> Recovery settings {showSettings ? "▴" : "▾"}
          </button>
        </div>
      </div>

      {showSettings ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={settings.enabled !== false}
                onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
              />
              System enabled
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={settings.emailAbandonedCart !== false}
                onChange={(e) => setSettings((s) => ({ ...s, emailAbandonedCart: e.target.checked }))}
              />
              Auto email reminders
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Mark abandoned after (minutes)
              <input
                type="number"
                min={15}
                value={settings.abandonAfterMinutes ?? 60}
                onChange={(e) => setSettings((s) => ({ ...s, abandonAfterMinutes: Number(e.target.value) || 60 }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-800"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Max email reminders
              <input
                type="number"
                min={0}
                max={5}
                value={settings.maxEmailReminders ?? 2}
                onChange={(e) => setSettings((s) => ({ ...s, maxEmailReminders: Number(e.target.value) || 0 }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-800"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={savingSettings}
            onClick={saveSettings}
            className="mt-3 rounded-lg bg-[#1d6fb8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#185f9e] disabled:opacity-60"
          >
            {savingSettings ? "Saving…" : "Save settings"}
          </button>
        </div>
      ) : null}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-6">
        {[
          { label: "Abandoned", value: stats.abandoned, tone: "text-amber-700" },
          { label: "Value", value: formatAdminPrice(stats.abandonedValue || 0), tone: "text-slate-900" },
          { label: "With phone", value: stats.withPhone ?? "—", tone: "text-emerald-700" },
          { label: "No contact", value: stats.missingContact ?? "—", tone: "text-rose-700" },
          { label: "Active now", value: stats.active, tone: "text-sky-700" },
          { label: "Recovered", value: stats.recovered, tone: "text-emerald-700" },
        ].map((c) => (
          <div
            key={c.label}
            className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900"
          >
            <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[11px]">
              {c.label}
            </p>
            <p className={`mt-0.5 truncate text-base font-bold sm:text-lg ${c.tone} dark:text-white`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar: status → contact filter → search (stacks cleanly on phones) */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 dark:border-slate-700 dark:bg-slate-900">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setPage(1);
                setStatus(t.key);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                status === t.key
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "border border-slate-200 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {t.label}
              {tabCount[t.key] != null ? (
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    status === t.key ? "bg-white/20" : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  }`}
                >
                  {tabCount[t.key]}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                key: "to_follow_up",
                label: `🔥 To follow up${stats.toFollowUp != null ? ` · ${stats.toFollowUp}` : ""}`,
              },
              { key: "all", label: "All contacts" },
              { key: "with_phone", label: `Has phone${stats.withPhone != null ? ` · ${stats.withPhone}` : ""}` },
              { key: "missing", label: `No contact${stats.missingContact != null ? ` · ${stats.missingContact}` : ""}` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setPage(1);
                  setContactFilter(t.key);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                  contactFilter === t.key
                    ? "bg-emerald-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <div className="inline-flex shrink-0 self-start overflow-hidden rounded-lg border border-slate-200 text-[11px] font-semibold dark:border-slate-600" role="group" aria-label="Sort">
            {[
              { key: "priority", label: "Hot first" },
              { key: "recent", label: "Newest" },
            ].map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={() => {
                  setPage(1);
                  setSort(o.key);
                }}
                className={`px-2.5 py-1.5 ${
                  sort === o.key
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <form
            className="flex w-full gap-2 sm:w-auto"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              load();
            }}
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, phone, city…"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm sm:w-64 dark:border-slate-600 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
            >
              Search
            </button>
          </form>
          </div>
        </div>
      </div>

      {/* Cart list — cards (phone + desktop), one row of actions each */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          Loading…
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          No carts in this view yet.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((cart) => {
            const name = String(cart.customer?.name || cart.shippingAddress?.name || "").trim();
            const phone = String(cart.customer?.phone || cart.shippingAddress?.phone || "").trim();
            const email = String(cart.customer?.email || "").trim();
            const city = String(cart.shippingAddress?.city || "").trim();
            const phoneOk = normalizeWhatsAppPhone(phone).ok;
            const stage = STAGE_LABEL[cart.checkoutStage] || null;
            const items = cart.items || [];
            const waLog = (cart.reminders || []).filter((r) => r.channel === "whatsapp");
            const waCount = waLog.length;
            const lastWa = waCount ? waLog[waLog.length - 1]?.sentAt : null;
            return (
              <li
                key={cart.id}
                className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
                  {/* Who */}
                  <div className="min-w-0 lg:w-64 lg:shrink-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewCart(cart)}
                        className="max-w-full truncate text-left text-sm font-bold text-slate-900 hover:text-[#1d6fb8] hover:underline dark:text-white"
                      >
                        {name || (phone ? "Customer" : "Guest")}
                      </button>
                      {stage ? (
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${stage.tone}`}>
                          {stage.label}
                        </span>
                      ) : null}
                      {lastWa ? (
                        <span
                          className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                          title={formatWhen(lastWa)}
                        >
                          ✓ Messaged {timeAgo(lastWa)}
                        </span>
                      ) : null}
                      {status === "all" ? (
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {cart.status}
                        </span>
                      ) : null}
                    </div>
                    {phone ? (
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                        <a href={`tel:${phone}`} className="font-semibold text-slate-700 hover:underline dark:text-slate-200">
                          {phone}
                        </a>
                        {phoneOk ? (
                          <span className="text-emerald-600" title="Valid mobile">
                            ✓
                          </span>
                        ) : (
                          <span className="rounded bg-amber-50 px-1 text-[10px] font-semibold text-amber-800" title="Incomplete / unusual number">
                            check number
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs text-rose-700">No phone yet — left before entering it</p>
                    )}
                    {email || city ? (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{[city, email].filter(Boolean).join(" · ")}</p>
                    ) : null}
                  </div>

                  {/* What */}
                  <button
                    type="button"
                    onClick={() => setViewCart(cart)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span className="flex shrink-0 -space-x-2">
                      {items.slice(0, 3).map((i, idx) => (
                        <span
                          key={`${i.productId}-${idx}`}
                          className="inline-block h-10 w-10 overflow-hidden rounded-lg border-2 border-white bg-slate-100 dark:border-slate-900"
                        >
                          {i.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img {...thumbProps(itemImageUrl(i.image))} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : null}
                        </span>
                      ))}
                    </span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-xs text-slate-700 dark:text-slate-300">
                        {items[0]?.name || "—"}
                        {items[0] ? ` × ${items[0].quantity}` : ""}
                      </span>
                      {items.length > 1 ? (
                        <span className="text-[11px] text-slate-400">+{items.length - 1} more</span>
                      ) : null}
                    </span>
                  </button>

                  {/* How much / when */}
                  <div className="flex items-center justify-between gap-3 lg:w-32 lg:shrink-0 lg:flex-col lg:items-end lg:gap-0.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{formatAdminPrice(cart.subtotal || 0)}</span>
                    <span className="text-[11px] text-slate-500" title={formatWhen(cart.lastActivityAt)}>
                      {timeAgo(cart.lastActivityAt)}
                      {waCount || cart.emailReminderCount
                        ? ` · ${waCount ? `WA ${waCount}` : ""}${waCount && cart.emailReminderCount ? " · " : ""}${
                            cart.emailReminderCount ? `Email ${cart.emailReminderCount}` : ""
                          }`
                        : ""}
                    </span>
                    {cart.convertedOrderNumber ? (
                      <span className="text-[11px] font-semibold text-emerald-600">→ {cart.convertedOrderNumber}</span>
                    ) : null}
                  </div>

                  {/* Actions — one row */}
                  <div className="flex flex-wrap items-center gap-1.5 lg:w-[310px] lg:shrink-0 lg:flex-nowrap lg:justify-end">
                    <button
                      type="button"
                      onClick={(e) => sendWhatsApp(cart, e)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                        lastWa
                          ? "border border-[#25D366] text-[#128C4A] hover:bg-emerald-50"
                          : "bg-[#25D366] text-white hover:bg-[#1fbe5b]"
                      }`}
                      title={phone ? "Open WhatsApp recovery message" : "Enter a phone number, then open WhatsApp"}
                    >
                      {!phone ? "+ Phone & WhatsApp" : lastWa ? "Message again" : "WhatsApp"}
                    </button>
                    {cart.convertedOrderNumber ? (
                      <a
                        href={`/orders?q=${encodeURIComponent(cart.convertedOrderNumber)}`}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800"
                      >
                        View order
                      </a>
                    ) : items.length > 0 ? (
                      <button
                        type="button"
                        disabled={convertingId === cart.id}
                        onClick={() => convertToOrder(cart)}
                        className="rounded-lg border border-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-400"
                      >
                        {convertingId === cart.id ? "Converting…" : "Convert"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setViewCart(cart)}
                      className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                    >
                      View
                    </button>
                    <details className="relative">
                      <summary
                        className="list-none cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 dark:border-slate-600 dark:text-slate-300 [&::-webkit-details-marker]:hidden"
                        aria-label="More actions"
                      >
                        ⋯
                      </summary>
                      <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() => sendEmail(cart)}
                          className="block w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Send email
                        </button>
                        <button
                          type="button"
                          onClick={() => setContactModal({ mode: "contact", cart })}
                          className="block w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Edit contact
                        </button>
                        <a
                          href={cart.recoverUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Open recover link
                        </a>
                        {cart.status !== "dismissed" ? (
                          <button
                            type="button"
                            onClick={() => patchAction(cart.id, "dismiss")}
                            className="block w-full px-3 py-2 text-left text-rose-700 hover:bg-rose-50 dark:hover:bg-slate-800"
                          >
                            Dismiss
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => patchAction(cart.id, "reopen")}
                            className="block w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </details>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-slate-200 px-2 py-1 disabled:opacity-40 dark:border-slate-600"
          >
            Prev
          </button>
          <span>
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-slate-200 px-2 py-1 disabled:opacity-40 dark:border-slate-600"
          >
            Next
          </button>
        </div>
      ) : null}

      {viewCart ? (
        <AbandonedCartDetailModal
          key={viewCart.id}
          cart={viewCart}
          cartList={rows}
          onSelectCart={setViewCart}
          converting={convertingId === viewCart.id}
          onClose={() => setViewCart(null)}
          onWhatsApp={sendWhatsApp}
          onEmail={sendEmail}
          onConvert={convertToOrder}
          onEditContact={(cart) => setContactModal({ mode: "contact", cart })}
          onDismiss={(id) => patchAction(id, "dismiss")}
          onReopen={(id) => patchAction(id, "reopen")}
        />
      ) : null}

      <AbandonedCartContactModal
        open={Boolean(contactModal)}
        mode={contactModal?.mode || "contact"}
        cart={contactModal?.cart || null}
        onClose={() => setContactModal(null)}
        onSubmit={onContactModalSubmit}
      />
    </div>
  );
}
