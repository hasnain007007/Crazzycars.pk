/**
 * Orders list table, laid out like Shopify's orders index: one line per order, sortable
 * headers, a column picker, Items and Customer hover cards, bulk actions.
 *
 * Smart fit: columns are shown in priority order and the ones that don't fit the screen
 * fold away (the footer says which), so there is no sideways scrolling unless the owner
 * turns "Fit to screen" off in Columns, which keeps the Order column pinned like Shopify.
 */
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, MessageCircle, Phone } from "lucide-react";
import { isStaleOrder, pendingAgeBadge } from "@/lib/orderUi";
import { formatCustomerListMeta, formatPhoneDisplay } from "@/lib/guestCustomerDisplay";
import { CustomerConfirmBadge } from "./CustomerConfirmBadge";
import { OrderStatusBadges } from "./OrderStatusBadges";
import { resolveAdvanceBadge } from "@/lib/advancePaymentBadge";
import { BulkActionBar } from "./BulkActionBar";
import { ReviewRequestRowButton } from "./OrderWhatsAppButton";
import { OpPopover } from "./OpPopover";
import { formatAdminPrice } from "@/lib/currency";
import { resolveInvoiceLogoUrl } from "@/lib/invoiceStoreMeta";
import { CHECK_W, DEFAULT_COLUMNS, fitColumns } from "@/lib/orderColumns";


const PAY_METHOD = {
  cod: "Cash on delivery",
  bankTransfer: "Bank transfer",
  bank: "Bank transfer",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  hbl: "HBL",
  meezan: "Meezan Bank",
  ubl: "UBL",
  stripe: "Card (archived)",
  paypal: "PayPal (archived)",
};

const formatMoney = (n) => formatAdminPrice(n);

function startOfLocalDay(value) {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Short relative datetime: "Today 9:17 pm", "Thu 4:36 pm", "5 Dec". */
function formatDate(d) {
  if (!d) return "—";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "—";
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
  const diffDays = Math.round((startOfLocalDay(date).getTime() - startOfLocalDay(new Date()).getTime()) / 86_400_000);
  if (diffDays === 0) return `Today ${time}`;
  if (diffDays === -1) return `Yesterday ${time}`;
  if (diffDays > -7 && diffDays < 0) return `${date.toLocaleDateString("en-GB", { weekday: "short" })} ${time}`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

const orderDisplayNumber = (n) => {
  const s = String(n || "").trim();
  if (!s) return "—";
  return s.startsWith("#") ? s : `#${s}`;
};

function SortHead({ col, sortKey, sortDir, onSortChange }) {
  if (!col.sort) return <span title={col.label}>{col.head || col.label}</span>;
  const on = sortKey === col.sort;
  return (
    <button type="button" className={`op-th-sort${on ? " is-on" : ""}`} onClick={() => onSortChange?.(col.sort)} aria-label={`Sort by ${col.label}`}>
      {col.label}
      <span aria-hidden>{on ? (sortDir === "asc" ? "↑" : "↓") : ""}</span>
    </button>
  );
}

function ItemsCell({ o, label }) {
  const lines = o.lineItems || [];
  if (!lines.length) return <span className="op-muted">{label}</span>;
  return (
    <OpPopover
      stopPropagation
      className="op-items-btn"
      ariaLabel={`${label} in ${o.orderNumber}`}
      label={
        <>
          {label}
          <ChevronDown size={13} aria-hidden />
        </>
      }
      width={300}
    >
      <ul className="op-items-list">
        {lines.map((it, i) => (
          <li key={i}>
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny product thumbs from any image host */}
            {it.image ? <img src={it.image} alt="" width={36} height={36} loading="lazy" /> : <span className="op-items-ph" aria-hidden />}
            <span className="min-w-0 flex-1">
              <span className="op-items-name">{it.name}</span>
              {it.variant || it.articleNo ? <span className="op-items-sub">{[it.variant, it.articleNo].filter(Boolean).join(" · ")}</span> : null}
            </span>
            <span className="op-items-qty">× {it.quantity}</span>
          </li>
        ))}
      </ul>
      {o.lineCount > lines.length ? <p className="op-items-more">+{o.lineCount - lines.length} more in the order</p> : null}
    </OpPopover>
  );
}

function CustomerCell({ r, showCity = true }) {
  const o = r.o;
  const waDigits = String(r.phoneRaw || "").replace(/\D/g, "").replace(/^0/, "92");
  return (
    <span className="op-hc" tabIndex={-1}>
      <span className="op-cell-one">
        <span className="op-trunc" style={{ fontWeight: 550 }}>
          {r.customer.primary}
        </span>
        {o.isRepeatToday ? (
          <span className="op-pill op-pill-sm op-tone-crit" title={`${o.ordersLast24h || 0} orders from this phone in the last 24 hours`}>
            {o.ordersLast24h || 2} today
          </span>
        ) : null}
      </span>
      {/* City under the name: always visible, costs no extra column width */}
      {showCity && r.place ? (
        <span className="op-cust-city" title={r.place}>
          {r.place}
        </span>
      ) : null}
      <span className="op-hc-card" role="tooltip" onClick={(e) => e.stopPropagation()}>
        <strong>{r.customer.primary}</strong>
        {r.customer.isGuest ? <span className="op-hc-sub">Guest checkout</span> : o.customerEmail ? <span className="op-hc-sub">{o.customerEmail}</span> : null}
        {r.phone ? <span>{r.phone}</span> : null}
        {r.place ? <span className="op-hc-sub">{r.place}</span> : null}
        {o.isRepeatToday ? <span className="op-hc-warn">{o.ordersLast24h} orders from this phone in 24 hours</span> : null}
        {r.phone ? (
          <span className="op-hc-actions">
            <a href={`tel:${r.phoneRaw}`}>
              <Phone size={13} aria-hidden /> Call
            </a>
            {waDigits.length >= 11 ? (
              <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">
                <MessageCircle size={13} aria-hidden /> WhatsApp
              </a>
            ) : null}
          </span>
        ) : null}
      </span>
    </span>
  );
}

export function OrdersTable({
  orders,
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onLimitChange,
  sortKey,
  sortDir,
  onSortChange,
  loading,
  onOrdersChanged,
  searchQuery = "",
  columns = DEFAULT_COLUMNS,
  fit = true,
  onShowColumns,
  selectionKey = "",
}) {
  const router = useRouter();
  const [selected, setSelected] = useState({});
  // A new filter or view is a new list: drop the old ticks so the bulk bar
  // never acts on orders the user can no longer see. Paging keeps them.
  const [selFor, setSelFor] = useState(selectionKey);
  if (selFor !== selectionKey) {
    setSelFor(selectionKey);
    setSelected({});
  }
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { shown, folded } = useMemo(() => fitColumns(columns, width, fit), [columns, width, fit]);

  const pageIds = useMemo(() => (orders || []).map((o) => o.id), [orders]);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selected[id]);
  const selectedIds = useMemo(() => Object.keys(selected).filter((k) => selected[k]), [selected]);
  const selectedCount = selectedIds.length;
  const headerIndeterminate = pageIds.some((id) => selected[id]) && !allOnPageSelected;
  const headerRef = useRef(null);

  useEffect(() => {
    if (headerRef.current) headerRef.current.indeterminate = headerIndeterminate;
  }, [headerIndeterminate, allOnPageSelected, loading]);

  const rangeFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeTo = Math.min(page * limit, total);

  const toggleRow = useCallback((id) => setSelected((p) => ({ ...p, [id]: !p[id] })), []);
  const toggleAllPage = useCallback(() => {
    setSelected((p) => {
      const next = { ...p };
      if (allOnPageSelected) for (const id of pageIds) delete next[id];
      else for (const id of pageIds) next[id] = true;
      return next;
    });
  }, [allOnPageSelected, pageIds]);
  const clearSelection = useCallback(() => setSelected({}), []);

  const getStoreSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { credentials: "include" });
      const json = await res.json();
      if (json.success) {
        const settings = json.settings || json.data || {};
        const g = settings.general || {};
        const inv = settings.invoice || {};
        const appearance = settings.appearance || {};
        return {
          storeName: g.storeName || process.env.NEXT_PUBLIC_STORE_NAME || "Store",
          logoUrl: resolveInvoiceLogoUrl(g.logoUrl || g.logo?.url || ""),
          phone: g.phone || "",
          email: g.email || "",
          website: g.website || "",
          address: g.address || "",
          footerText: g.footerText || "",
          currency: g.currency || g.defaultCurrency || "PKR",
          primaryColor: appearance.primaryColor || "#1A7A4C",
          ntn: inv.ntn || "",
          strn: inv.strn || "",
          bankName: inv.bankName || "",
          bankAccountTitle: inv.bankAccountTitle || "",
          bankAccountNumber: inv.bankAccountNumber || "",
          bankIban: inv.bankIban || "",
          terms: inv.terms || "",
          footerNote: inv.footerNote || "",
        };
      }
    } catch {
      /* ignore */
    }
    return { storeName: process.env.NEXT_PUBLIC_STORE_NAME || "Store", logoUrl: "" };
  }, []);

  /** Everything a row shows, worked out once (table and phone cards use the same data). */
  const rows = useMemo(
    () =>
      (orders || []).map((o) => {
        const customer = formatCustomerListMeta({ name: o.customerName, email: o.customerEmail, phone: o.customerPhone });
        const phoneRaw = customer.phone || o.customerPhone || "";
        const advance = resolveAdvanceBadge(o);
        return {
          o,
          customer,
          phoneRaw,
          phone: formatPhoneDisplay(phoneRaw),
          place: [o.shippingCity, o.shippingCountry && o.shippingCountry !== "Pakistan" ? o.shippingCountry : ""].filter(Boolean).join(", "),
          items: o.itemCount === 1 ? "1 item" : `${o.itemCount || 0} items`,
          tags: Array.isArray(o.tags) ? o.tags : [],
          age: pendingAgeBadge(o.createdAt, o.orderStatus, o.paymentStatus),
          stale: o.isStale || isStaleOrder(o.orderStatus, o.paymentStatus, o.createdAt),
          advance,
          reviewDue: o.orderStatus === "delivered" && !o.reviewRequestedAt,
          courier: o.liveStatus ? [o.liveStatus, o.liveLocation].filter(Boolean).join(" · ") : o.trackingNumber ? `Booked · ${o.trackingNumber}` : "",
          courierTitle: o.liveStatus
            ? `Latest courier update${o.liveStatusAt ? ` (${formatDate(o.liveStatusAt)})` : ""}${o.trackingNumber ? ` · ${o.trackingNumber}` : ""}`
            : o.trackingNumber
              ? "Courier not refreshed yet"
              : "Not booked with a courier yet",
          source: o.origin && o.origin !== "—" ? o.origin : "Not known",
          sourceTitle: [o.origin, o.customerIpSummary || o.customerIp].filter(Boolean).join(" · ") || "No source saved",
        };
      }),
    [orders]
  );

  const cell = (id, r) => {
    const o = r.o;
    switch (id) {
      case "order":
        return (
          <span className="op-cell-one">
            <Link href={`/orders/${o.id}`} className="op-order-link op-trunc" onClick={(e) => e.stopPropagation()}>
              {orderDisplayNumber(o.orderNumber)}
            </Link>
            {r.stale ? (
              <span className="op-pill op-pill-sm op-tone-crit" title="Pending and unpaid for 10+ days">
                Stale
              </span>
            ) : null}
          </span>
        );
      case "date":
        return (
          <span className="op-cell-one" title={new Date(o.createdAt).toLocaleString()}>
            <span className="op-trunc">{formatDate(o.createdAt)}</span>
          </span>
        );
      case "customer":
        // Skip the line under the name when the separate City column is showing.
        return <CustomerCell r={r} showCity={!shown.some((c) => c.id === "city")} />;
      case "total":
        return <span className="op-num">{formatMoney(o.total)}</span>;
      case "payment":
        return (
          <span className="op-cell-badges">
            <OrderStatusBadges order={o} mode="payment" />
            {r.advance ? (
              <span
                className={`op-pill op-pill-sm ${r.advance.kind === "pending" ? "op-tone-warn" : "op-tone-ok"}`}
                title={r.advance.kind === "pending" ? "Booking advance not received yet" : "Booking advance received"}
              >
                {r.advance.kind === "pending" ? "Advance due" : "Advance paid"}
              </span>
            ) : null}
          </span>
        );
      case "fulfillment":
        return <OrderStatusBadges order={o} orderStatus={o.orderStatus} paymentStatus={null} mode="fulfillmentOnly" />;
      case "reply":
        return <CustomerConfirmBadge order={o} compact />;
      case "items":
        return <ItemsCell o={o} label={r.items} />;
      case "delivery":
        if (r.reviewDue)
          return (
            <span onClick={(e) => e.stopPropagation()}>
              <ReviewRequestRowButton order={o} />
            </span>
          );
        // Always show fulfillment (Delivered / Unfulfilled / Shipped…) here;
        // courier tracking is secondary when present.
        return (
          <span className="op-cell-badges">
            <OrderStatusBadges order={o} orderStatus={o.orderStatus} paymentStatus={null} mode="fulfillmentOnly" />
            {r.courier ? (
              <span className="op-trunc op-block op-muted" title={r.courierTitle}>
                {r.courier}
              </span>
            ) : null}
          </span>
        );
      case "channel":
        return (
          <span className="op-trunc op-block" title={r.sourceTitle}>
            {r.source}
          </span>
        );
      case "waiting":
        return r.age && r.age.bracket !== "0-3" ? (
          <span className="op-pill op-pill-sm" style={r.age.style} title="Still open since the order came in">
            {r.age.label}
          </span>
        ) : (
          <span className="op-muted">{r.age ? r.age.label : "—"}</span>
        );
      case "city":
        return <span className="op-trunc op-block">{r.place || "—"}</span>;
      case "phone":
        return <span className="op-trunc op-block op-num-l">{r.phone || "—"}</span>;
      case "method":
        return <span className="op-trunc op-block">{o.courier || (o.trackingNumber ? "Booked" : "—")}</span>;
      case "paymethod":
        return <span className="op-trunc op-block">{PAY_METHOD[o.paymentMethod] || o.paymentMethod || "—"}</span>;
      case "tags":
        return r.tags.length ? (
          <span className="op-cell-one" title={r.tags.join(", ")}>
            <span className="op-pill op-pill-sm op-tone-neutral">{r.tags[0]}</span>
            {r.tags.length > 1 ? <span className="op-muted">+{r.tags.length - 1}</span> : null}
          </span>
        ) : (
          <span className="op-muted">—</span>
        );
      case "device":
        return (
          <span className="op-trunc op-block op-num-l" title={o.customerIpSummary || o.customerIp || undefined}>
            {[o.customerDevice, o.customerIp].filter(Boolean).join(" · ") || "—"}
          </span>
        );
      default:
        return null;
    }
  };

  const empty = !loading && (!orders || !orders.length);
  const q = String(searchQuery || "").trim();
  const trackingHint = /^[A-Za-z]{0,4}\d{8,}$/.test(q.replace(/[\s_-]/g, "")) || /^(GW|PE|PX)/i.test(q);
  const tableMin = shown.reduce((a, c) => a + c.min, CHECK_W);

  return (
    <div>
      <BulkActionBar
        selectedIds={selectedIds}
        selectedCount={selectedCount}
        onClear={clearSelection}
        onUpdated={onOrdersChanged}
        getStoreSettings={getStoreSettings}
      />

      <div ref={wrapRef} className={`op-table-wrap${fit ? "" : " is-scroll"}`} role="region" aria-label="Orders table">
        {empty ? (
          <div className="op-empty">
            <p className="op-empty-title">No orders found</p>
            <p className="op-muted">
              {trackingHint
                ? `No order is linked to tracking “${q}”. Check the CN on the courier label, or open the order and confirm tracking was saved.`
                : "Try a different view, or remove a filter."}
            </p>
          </div>
        ) : (
          <table className="op-table op-ix" style={{ minWidth: fit ? undefined : tableMin }}>
            <colgroup>
              <col style={{ width: CHECK_W }} />
              {shown.map((c) => (
                <col key={c.id} style={{ width: c.min }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th className="op-c-check">
                  <input
                    ref={headerRef}
                    type="checkbox"
                    checked={allOnPageSelected && pageIds.length > 0}
                    onChange={toggleAllPage}
                    aria-label="Select all on this page"
                  />
                </th>
                {shown.map((c) => (
                  <th key={c.id} className={`op-c-${c.id}${c.align === "right" ? " is-right" : ""}`}>
                    <SortHead col={c} sortKey={sortKey} sortDir={sortDir} onSortChange={onSortChange} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="is-loading">
                      <td colSpan={shown.length + 1}>
                        <div className="op-skel" />
                      </td>
                    </tr>
                  ))
                : rows.map((r) => {
                    const o = r.o;
                    const isRowSel = !!selected[o.id];
                    return (
                      <tr
                        key={o.id}
                        tabIndex={0}
                        className={isRowSel ? "is-selected" : undefined}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey) window.open(`/orders/${o.id}`, "_blank");
                          else router.push(`/orders/${o.id}`);
                        }}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter") router.push(`/orders/${o.id}`);
                          if (e.key === " ") {
                            e.preventDefault();
                            toggleRow(o.id);
                          }
                        }}
                      >
                        <td className="op-c-check" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" checked={isRowSel} onChange={() => toggleRow(o.id)} aria-label={`Select order ${o.orderNumber}`} />
                        </td>
                        {shown.map((c) => (
                          <td key={c.id} className={`op-c-${c.id}${c.align === "right" ? " is-right" : ""}`}>
                            {cell(c.id, r)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        )}
      </div>

      {/* Phones: one card per order, everything readable without scrolling sideways. */}
      {!empty ? (
        <ul className="op-cards" aria-label="Orders">
          {(loading ? [] : rows).map((r) => {
            const o = r.o;
            return (
              <li key={o.id}>
                <Link href={`/orders/${o.id}`} className="op-card-row">
                  <div className="op-card-line">
                    <span className="op-order-link">{orderDisplayNumber(o.orderNumber)}</span>
                    <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{formatMoney(o.total)}</span>
                  </div>
                  <div className="op-card-line" style={{ marginTop: 2 }}>
                    <span className="op-trunc" style={{ fontWeight: 550 }}>
                      {r.customer.primary}
                    </span>
                    <span className="op-muted" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                      {formatDate(o.createdAt)}
                    </span>
                  </div>
                  <div className="op-cell-sub">{[r.phone, r.place, r.items, r.source !== "Not known" ? r.source : ""].filter(Boolean).join(" · ")}</div>
                  {r.courier ? <div className="op-cell-sub">{r.courier}</div> : null}
                  <div className="op-card-badges">
                    <OrderStatusBadges order={o} mode="payment" />
                    <OrderStatusBadges order={o} orderStatus={o.orderStatus} paymentStatus={null} mode="fulfillmentOnly" />
                    <CustomerConfirmBadge order={o} compact />
                    {r.advance?.kind === "pending" ? <span className="op-pill op-tone-warn">Advance due</span> : null}
                    {r.age && r.age.bracket !== "0-3" ? (
                      <span className="op-pill" style={r.age.style}>
                        {r.age.label}
                      </span>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
          {loading ? (
            <li className="op-muted" style={{ padding: 16 }}>
              Loading orders…
            </li>
          ) : null}
        </ul>
      ) : null}

      <div className="op-footer">
        <div className="op-footer-left">
          <span>
            <strong className="op-num">
              {rangeFrom}–{rangeTo}
            </strong>{" "}
            of <strong className="op-num">{total.toLocaleString()}</strong>
          </span>
          <label className="op-rows">
            Rows
            <select value={limit} onChange={(e) => onLimitChange?.(Number(e.target.value))} className="op-select" aria-label="Rows per page">
              {[25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {folded.length ? (
            <button type="button" className="op-folded" onClick={onShowColumns} title={folded.map((c) => c.label).join(", ")}>
              {folded.length} {folded.length === 1 ? "column" : "columns"} hidden to fit your screen: {folded.map((c) => c.label).join(", ")}
            </button>
          ) : null}
        </div>
        <div className="op-pager">
          <button type="button" disabled={page <= 1 || loading} onClick={() => onPageChange(page - 1)} className="op-btn op-btn-secondary op-icon-btn" aria-label="Previous page">
            <ChevronLeft size={16} aria-hidden />
          </button>
          <span className="op-num">
            Page {page} of {Math.max(1, totalPages)}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading || totalPages <= 1}
            onClick={() => onPageChange(page + 1)}
            className="op-btn op-btn-secondary op-icon-btn"
            aria-label="Next page"
          >
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
