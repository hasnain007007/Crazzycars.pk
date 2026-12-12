"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { formatAdminPrice } from "@/lib/currency";
import { getAbandonedCartWhatsAppMessage } from "@/lib/abandonedCart";
import { openWhatsApp } from "@/components/orders/OrderWhatsAppButton";
import { getAdminSettings } from "@/lib/adminSettingsCache";
import { AbandonedCartDetailModal } from "@/components/abandoned-carts/AbandonedCartDetailModal";
import { AbandonedCartContactModal } from "@/components/abandoned-carts/AbandonedCartContactModal";
import { CartFunnelCard } from "@/components/abandoned-carts/CartFunnelCard";
import { BulkWhatsAppButton } from "@/components/abandoned-carts/BulkWhatsAppButton";
import { WhatsAppQueueButton } from "@/components/abandoned-carts/WhatsAppQueue";
import { normalizeWhatsAppPhone } from "@/lib/pkPhone";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";
import { thumbProps } from "@/lib/mediaThumb";
import { Bell, Download, Settings2 } from "lucide-react";
import { downloadCsv } from "@/lib/downloadCsv";
import { AdminPage, PageHeader, StatRow, SearchInput, Segmented, MoreMenu, Pager } from "@/components/ui/AdminPage";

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
  { key: "active", label: "Still shopping" },
  { key: "recovered", label: "Recovered" },
  { key: "dismissed", label: "Dismissed" },
  { key: "all", label: "All" },
];

export function AbandonedCartsPage() {
  const [status, setStatus] = useState("abandoned");
  const [q, setQ] = useState("");
  /** all | with_phone | missing — reachability filter for recovery work. */
  const [contactFilter, setContactFilter] = useState("all");
  /** priority = hot first (not messaged → has phone → reached checkout → recent) | recent | value */
  const [sort, setSort] = useState("priority");
  /** any | today | 7 | 30 — last activity window */
  const [range, setRange] = useState("any");
  const [selected, setSelected] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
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
    recoveredValue: 0,
  });
  const [contactModal, setContactModal] = useState(null); // { mode, cart }
  const [settings, setSettings] = useState({
    enabled: true,
    abandonAfterMinutes: 60,
    maxEmailReminders: 2,
    reminderIntervalHours: 24,
    emailAbandonedCart: true,
    pushEnabled: true,
    pushStepsHours: [1, 24],
    whatsappAuto: false,
    whatsappAfterHours: 2,
    quietStartHour: 22,
    quietEndHour: 9,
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
      if (range !== "any") params.set("range", range);
      const res = await fetch(`/api/abandoned-carts?${params}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to load");
        return;
      }
      setRows(json.carts || []);
      setSelected(new Set());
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
  }, [status, page, q, contactFilter, sort, range]);

  function exportCsv() {
    const params = new URLSearchParams({ status, sort, format: "csv" });
    if (q.trim()) params.set("q", q.trim());
    if (contactFilter && contactFilter !== "all") params.set("contact", contactFilter);
    if (range !== "any") params.set("range", range);
    void downloadCsv(`/api/abandoned-carts?${params}`, "abandoned-carts.csv");
  }

  function toggleSelected(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function bulkAction(action) {
    const ids = [...selected];
    if (!ids.length) return;
    if (action === "dismiss" && !window.confirm(`Dismiss ${ids.length} cart${ids.length === 1 ? "" : "s"}? You can reopen them from the Dismissed tab.`)) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/abandoned-carts", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.error || "Could not update carts");
        return;
      }
      toast.success(`${json.updated} cart${json.updated === 1 ? "" : "s"} ${action === "dismiss" ? "dismissed" : "reopened"}`);
      await load({ silent: true });
    } catch {
      toast.error("Network error");
    } finally {
      setBulkBusy(false);
    }
  }

  async function copyCartLink(cart) {
    if (!cart?.recoverUrl) {
      toast.error("This cart has no link");
      return;
    }
    try {
      await navigator.clipboard.writeText(cart.recoverUrl);
      toast.success("Cart link copied. Paste it in a chat and their cart opens with the same items.");
    } catch {
      window.prompt("Copy this cart link:", cart.recoverUrl);
    }
  }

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

  const selectableIds = rows.filter((c) => c.status !== "recovered").map((c) => c.id);
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selected.has(id));

  return (
    <AdminPage wide>
      <PageHeader
        title="Abandoned carts"
        subtitle="People who added items but didn’t place the order. Their phone is saved as they type it, so you can follow up."
        actions={
          <>
            <button type="button" onClick={exportCsv} className="adm-btn" title="Download the carts in this view as a spreadsheet">
              <Download aria-hidden />
              Export
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              aria-expanded={showSettings}
              className="adm-btn"
            >
              <Settings2 aria-hidden />
              Reminder settings
            </button>
            {/* Paid WhatsApp API sender — only appears if API keys are ever added on the server. */}
            <BulkWhatsAppButton onSent={() => load({ silent: true })} />
            <WhatsAppQueueButton
              count={stats.toFollowUp}
              waSettings={waSettings}
              onLogged={(cart) => {
                mergeCartIntoUi(cart);
                setStats((s) => ({ ...s, toFollowUp: Math.max(0, (s.toFollowUp || 0) - 1) }));
              }}
            />
          </>
        }
      />

      {showSettings ? (
        <div className="adm-card adm-card-pad">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={settings.enabled !== false}
                onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
              />
              Track abandoned carts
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
                className="adm-input mt-1 w-full"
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
                className="adm-input mt-1 w-full"
              />
            </label>
          </div>

          <h3 className="mt-5 text-[13px] font-semibold text-[var(--a-text)]">Automatic reminders</h3>
          <p className="mt-0.5 text-xs text-[var(--a-sub)]">
            Sent only to shoppers who left items in their cart and haven’t ordered. Nothing is sent at night.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={settings.pushEnabled !== false}
                onChange={(e) => setSettings((s) => ({ ...s, pushEnabled: e.target.checked }))}
              />
              Phone notifications
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              First notification after (hours)
              <input
                type="number"
                min={0.5}
                max={168}
                step={0.5}
                value={settings.pushStepsHours?.[0] ?? 1}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, pushStepsHours: [Number(e.target.value) || 1, s.pushStepsHours?.[1] ?? 24] }))
                }
                className="adm-input mt-1 w-full"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Second notification after (hours)
              <input
                type="number"
                min={1}
                max={168}
                value={settings.pushStepsHours?.[1] ?? 24}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, pushStepsHours: [s.pushStepsHours?.[0] ?? 1, Number(e.target.value) || 24] }))
                }
                className="adm-input mt-1 w-full"
              />
            </label>
            <div />
            <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                className="mt-1"
                checked={settings.whatsappAuto === true}
                onChange={(e) => setSettings((s) => ({ ...s, whatsappAuto: e.target.checked }))}
              />
              <span>
                Automatic WhatsApp
                <span className="block text-[11px] text-[var(--a-sub)]">
                  One message per cart. Needs the WhatsApp Business API; Meta charges per message.
                </span>
              </span>
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              WhatsApp after (hours)
              <input
                type="number"
                min={0.5}
                max={48}
                step={0.5}
                value={settings.whatsappAfterHours ?? 2}
                onChange={(e) => setSettings((s) => ({ ...s, whatsappAfterHours: Number(e.target.value) || 2 }))}
                className="adm-input mt-1 w-full"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Quiet from (hour, 0–23)
              <input
                type="number"
                min={0}
                max={23}
                value={settings.quietStartHour ?? 22}
                onChange={(e) => setSettings((s) => ({ ...s, quietStartHour: Number(e.target.value) }))}
                className="adm-input mt-1 w-full"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Quiet until (hour, 0–23)
              <input
                type="number"
                min={0}
                max={23}
                value={settings.quietEndHour ?? 9}
                onChange={(e) => setSettings((s) => ({ ...s, quietEndHour: Number(e.target.value) }))}
                className="adm-input mt-1 w-full"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={savingSettings}
            onClick={saveSettings}
            className="adm-btn adm-btn-primary mt-3"
          >
            {savingSettings ? "Saving…" : "Save settings"}
          </button>
        </div>
      ) : null}

      <StatRow
        items={[
          { label: "Left without ordering", value: stats.abandoned },
          { label: "Value left in carts", value: formatAdminPrice(stats.abandonedValue || 0) },
          { label: "Have a phone", value: stats.withPhone ?? "—" },
          { label: "No phone or email", value: stats.missingContact ?? "—" },
          { label: "Shopping right now", value: stats.active },
          {
            label: "Came back and ordered",
            value: stats.recovered,
            note: stats.recoveredValue ? `${formatAdminPrice(stats.recoveredValue)} in orders` : undefined,
          },
        ]}
      />

      <CartFunnelCard />

      <div className="adm-card">
        <div className="adm-toolbar" style={{ borderBottom: "1px solid var(--a-border)" }}>
          <Segmented
            label="Cart status"
            value={status}
            onChange={(v) => {
              setPage(1);
              setStatus(v);
            }}
            options={STATUS_TABS.map((t) => ({ value: t.key, label: t.label, count: tabCount[t.key] }))}
          />
        </div>
        <div className="adm-toolbar">
          <Segmented
            label="Contact"
            value={contactFilter}
            onChange={(v) => {
              setPage(1);
              setContactFilter(v);
            }}
            options={[
              { value: "to_follow_up", label: "Not messaged yet", count: stats.toFollowUp },
              { value: "with_phone", label: "Has phone", count: stats.withPhone },
              { value: "missing", label: "No contact", count: stats.missingContact },
              { value: "all", label: "Everyone" },
            ]}
          />
          <form
            className="adm-actions"
            style={{ flex: "1 1 260px", flexWrap: "nowrap" }}
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              load();
            }}
          >
            <SearchInput value={q} onChange={setQ} placeholder="Search name, phone or city" />
            <select
              className="adm-select"
              aria-label="Sort"
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
            >
              <option value="priority">Most likely to buy</option>
              <option value="recent">Newest first</option>
              <option value="value">Biggest carts first</option>
            </select>
            <select
              className="adm-select"
              aria-label="Last active"
              value={range}
              onChange={(e) => {
                setPage(1);
                setRange(e.target.value);
              }}
            >
              <option value="any">Any time</option>
              <option value="today">Today</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </form>
        </div>

      {rows.length > 0 && !loading ? (
        <div className="adm-bulkbar">
          <label className="adm-bulkbar-check">
            <input
              type="checkbox"
              checked={allSelected}
              disabled={!selectableIds.length}
              onChange={() => setSelected(allSelected ? new Set() : new Set(selectableIds))}
            />
            {selected.size ? `${selected.size} selected` : "Select all on this page"}
          </label>
          {selected.size ? (
            <div className="adm-actions">
              {status === "dismissed" ? (
                <button type="button" className="adm-btn adm-btn-sm" disabled={bulkBusy} onClick={() => bulkAction("reopen")}>
                  Reopen
                </button>
              ) : (
                <button type="button" className="adm-btn adm-btn-sm adm-btn-critical" disabled={bulkBusy} onClick={() => bulkAction("dismiss")}>
                  Dismiss
                </button>
              )}
              <button type="button" className="adm-btn adm-btn-sm" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Cart list — cards (phone + desktop), one row of actions each */}
      {loading ? (
        <div className="adm-empty" style={{ borderTop: "1px solid var(--a-border)" }}>
          Loading carts…
        </div>
      ) : rows.length === 0 ? (
        <div className="adm-empty" style={{ borderTop: "1px solid var(--a-border)" }}>
          <strong>No carts here</strong>
          Try another filter above.
        </div>
      ) : (
        <ul className="adm-cart-list">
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
                className="adm-cart-row"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
                  {/* Who */}
                  <div className="min-w-0 lg:w-64 lg:shrink-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cart.status !== "recovered" ? (
                        <input
                          type="checkbox"
                          className="adm-row-check"
                          aria-label={`Select ${name || phone || "cart"}`}
                          checked={selected.has(cart.id)}
                          onChange={() => toggleSelected(cart.id)}
                        />
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setViewCart(cart)}
                        className="max-w-full truncate text-left text-sm font-semibold text-[var(--a-text)] hover:underline"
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
                      {cart.pushOn ? (
                        <span
                          className="inline-flex items-center gap-0.5 rounded-md bg-[var(--a-info-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--a-info)]"
                          title="Allowed phone notifications, so reminders go out automatically"
                        >
                          <Bell className="h-3 w-3" aria-hidden />
                          Notifications on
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
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatAdminPrice(cart.status === "recovered" && cart.orderTotal > 0 ? cart.orderTotal : cart.subtotal || 0)}
                    </span>
                    <span className="text-[11px] text-slate-500" title={formatWhen(cart.lastActivityAt)}>
                      {timeAgo(cart.lastActivityAt)}
                      {[
                        cart.pushReminderCount ? `Notified ${cart.pushReminderCount}` : "",
                        waCount ? `WA ${waCount}` : "",
                        cart.emailReminderCount ? `Email ${cart.emailReminderCount}` : "",
                      ]
                        .filter(Boolean)
                        .map((x) => ` · ${x}`)
                        .join("")}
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
                      className={`adm-btn adm-btn-sm${lastWa ? "" : " adm-btn-primary"}`}
                      title={phone ? "Open WhatsApp recovery message" : "Enter a phone number, then open WhatsApp"}
                    >
                      {!phone ? "Add phone" : lastWa ? "Message again" : "WhatsApp"}
                    </button>
                    {cart.convertedOrderNumber ? (
                      <a
                        href={`/orders?q=${encodeURIComponent(cart.convertedOrderNumber)}`}
                        className="adm-btn adm-btn-sm"
                      >
                        View order
                      </a>
                    ) : items.length > 0 ? (
                      <button
                        type="button"
                        disabled={convertingId === cart.id}
                        onClick={() => convertToOrder(cart)}
                        className="adm-btn adm-btn-sm"
                        title="Make an order from this cart"
                      >
                        {convertingId === cart.id ? "Making order…" : "Make order"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setViewCart(cart)}
                      className="adm-btn adm-btn-sm"
                    >
                      View
                    </button>
                    <MoreMenu>
                      <button type="button" role="menuitem" onClick={() => sendEmail(cart)}>
                        Send email
                      </button>
                      <button type="button" role="menuitem" onClick={() => setContactModal({ mode: "contact", cart })}>
                        Edit contact
                      </button>
                      <button type="button" role="menuitem" onClick={() => copyCartLink(cart)}>
                        Copy cart link
                      </button>
                      <a role="menuitem" href={cart.recoverUrl} target="_blank" rel="noreferrer">
                        Open their cart link
                      </a>
                      {cart.status !== "dismissed" ? (
                        <button
                          type="button"
                          role="menuitem"
                          className="adm-menu-crit"
                          onClick={() => patchAction(cart.id, "dismiss")}
                        >
                          Dismiss
                        </button>
                      ) : (
                        <button type="button" role="menuitem" onClick={() => patchAction(cart.id, "reopen")}>
                          Reopen
                        </button>
                      )}
                    </MoreMenu>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Pager page={page} totalPages={totalPages} onPage={setPage} />
      </div>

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
    </AdminPage>
  );
}
