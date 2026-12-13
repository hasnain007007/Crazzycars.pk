/**
 * Orders list page, laid out like Shopify's orders index:
 *   header (Export · Update courier status · Create order)
 *   metrics bar with a date range
 *   one card: view tabs (the shop's order steps, with counts) + Sort + Columns,
 *             search and filter pills, the table, pagination.
 *
 * Smart bits: filters live in the address bar (refresh / Back / sharing keep them),
 * search says what it recognised (tracking no., phone, order no.), Enter opens a single
 * match, "/" jumps to search, and the chosen columns / rows / dates are remembered.
 */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowUpDown, Check, ChevronDown, Columns3, RefreshCw } from "lucide-react";
import { useAdminSearchSeed } from "@/lib/useAdminSearchSeed";
import { OrderFilters } from "./OrderFilters";
import { OrdersTable } from "./OrdersTable";
import { DEFAULT_COLUMNS, ORDER_COLUMNS } from "@/lib/orderColumns";
import { OrderMetricsBar } from "./OrderMetricsBar";
import { OpPopover } from "./OpPopover";
import { looksLikeProductTitleSearch, looksLikeTrackingId } from "@/lib/orderSearch";
import "@/app/orders-polaris.css";

/**
 * Views shown as tabs, in the order an order moves through the shop: the customer confirms
 * on WhatsApp → booking advance (only for orders that need one) → we book the courier →
 * delivered or returned → we ask for a review. Each is a saved view on the API with a count.
 */
const TABS = [
  { key: "all", label: "All" },
  { key: "awaitingCustomer", label: "To confirm", hint: "Waiting for the customer to say yes" },
  { key: "advanceUnpaid", label: "Advance due", hint: "Booking advance not received yet" },
  { key: "toShip", label: "Ready to send", hint: "Confirmed. Pack it and book the courier" },
  { key: "withCourier", label: "With courier", hint: "On the way to the customer" },
  { key: "returned", label: "Returned", hint: "Came back in the last 30 days" },
  { key: "reviewDue", label: "Ask for review", hint: "Delivered in the last 45 days, not asked yet" },
  { key: "unpaid", label: "Unpaid", hint: "Money not received yet" },
];
const MORE_VIEWS = [
  { key: "today", label: "Today", hint: "Placed today" },
  { key: "unfulfilled", label: "Not sent yet", hint: "Not handed to a courier yet" },
  { key: "stuck", label: "Stuck with courier", hint: "Sent 10+ days ago, still not delivered" },
  { key: "needsAttention", label: "Needs attention", hint: "Pending and unpaid for 10+ days" },
];
const VIEW_LABELS = Object.fromEntries([...TABS, ...MORE_VIEWS].map((v) => [v.key, v.label]));

const SORTS = [
  { key: "date", label: "Date", dirs: ["Newest first", "Oldest first"] },
  { key: "number", label: "Order number", dirs: ["Highest first", "Lowest first"] },
  { key: "customer", label: "Customer name", dirs: ["Z–A", "A–Z"] },
  { key: "total", label: "Total", dirs: ["Highest first", "Lowest first"] },
];

const PREFS_KEY = "cc-orders-list-v1";
function readPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

/** yyyy-mm-dd in the browser's day, `n` days from today. */
const dayOffset = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
};
const METRIC_RANGE_DATES = { today: [0, 0], yesterday: [-1, -1], "7d": [-6, 0], "30d": [-29, 0] };

export function OrdersPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const param = (k, d = "") => (searchParams.get(k) || d).trim() || d;

  // Everything starts from the address bar, so links like /orders?view=toShip work.
  const [search, setSearch] = useState(() => param("q"));
  useAdminSearchSeed(setSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(() => param("q"));
  const [status, setStatus] = useState(() => (searchParams.get("status") || "all").trim() || "all");
  const [paymentStatus, setPaymentStatus] = useState(() => param("paymentStatus", "all"));
  const [dateFrom, setDateFrom] = useState(() => param("from"));
  const [dateTo, setDateTo] = useState(() => param("to"));
  const [tag, setTag] = useState(() => param("tag"));
  const [debouncedTag, setDebouncedTag] = useState(() => param("tag").toLowerCase());
  const [customerConfirm, setCustomerConfirm] = useState(() => param("customerConfirm", "all"));
  const [origin, setOrigin] = useState(() => param("origin", "all"));
  const [view, setView] = useState(() => {
    const v = (searchParams.get("view") || "").trim();
    return VIEW_LABELS[v] ? v : "all";
  });
  const [productId, setProductId] = useState(() => param("productId"));
  const [productFilter, setProductFilter] = useState(null);
  const [page, setPage] = useState(() => Math.max(1, Number(param("page", "1")) || 1));
  const [sortKey, setSortKey] = useState(() => param("sort", "date"));
  const [sortDir, setSortDir] = useState(() => (param("dir", "desc") === "asc" ? "asc" : "desc"));

  // Remembered on this computer: rows per page, columns, fit, metrics dates.
  const [limit, setLimit] = useState(50);
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [fit, setFit] = useState(true);
  const [metricRange, setMetricRange] = useState("today");
  const [prefsReady, setPrefsReady] = useState(false);
  useEffect(() => {
    const p = readPrefs();
    if ([25, 50, 100].includes(p.limit)) setLimit(p.limit);
    if (Array.isArray(p.columns)) setColumns(p.columns.filter((id) => ORDER_COLUMNS.some((c) => c.id === id)));
    if (typeof p.fit === "boolean") setFit(p.fit);
    if (["today", "yesterday", "7d", "30d"].includes(p.metricRange)) setMetricRange(p.metricRange);
    setPrefsReady(true);
  }, []);
  useEffect(() => {
    if (!prefsReady) return;
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ limit, columns, fit, metricRange }));
    } catch {
      /* private mode */
    }
  }, [prefsReady, limit, columns, fit, metricRange]);

  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [views, setViews] = useState({});
  const [loading, setLoading] = useState(true);
  const [liveSyncBusy, setLiveSyncBusy] = useState(false);
  const [liveSyncProgress, setLiveSyncProgress] = useState("");
  const [liveSyncSummary, setLiveSyncSummary] = useState(null);
  const searchRef = useRef(null);
  const columnsBtnRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedTag(tag.trim().toLowerCase()), 350);
    return () => clearTimeout(t);
  }, [tag]);

  // Courier CN / tracking paste: jump to All so shipped orders aren't hidden by tabs.
  useEffect(() => {
    if (!debouncedSearch || !looksLikeTrackingId(debouncedSearch)) return;
    if (view !== "all") setView("all");
    if (status !== "all") setStatus("all");
    if (paymentStatus !== "all") setPaymentStatus("all");
    if (customerConfirm !== "all") setCustomerConfirm("all");
    if (origin !== "all") setOrigin("all");
  }, [debouncedSearch, view, status, paymentStatus, customerConfirm, origin]);

  // Any filter change goes back to page 1 (but not on first load from a shared link).
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setPage(1);
  }, [debouncedSearch, status, paymentStatus, dateFrom, dateTo, debouncedTag, customerConfirm, view, limit, productId, origin, sortKey, sortDir]);

  /** Filters only (shared by the list, the export and the address bar). */
  const filterParams = useMemo(() => {
    const p = new URLSearchParams();
    if (debouncedSearch) p.set("search", debouncedSearch);
    if (status !== "all") p.set("status", status);
    if (paymentStatus !== "all") p.set("paymentStatus", paymentStatus);
    if (dateFrom) p.set("from", dateFrom);
    if (dateTo) p.set("to", dateTo);
    if (debouncedTag) p.set("tag", debouncedTag);
    if (customerConfirm !== "all") p.set("customerConfirm", customerConfirm);
    if (origin !== "all") p.set("origin", origin);
    if (view && view !== "all") p.set("view", view);
    if (productId) p.set("productId", productId);
    return p;
  }, [debouncedSearch, status, paymentStatus, dateFrom, dateTo, debouncedTag, customerConfirm, origin, view, productId]);

  const queryString = useMemo(() => {
    const p = new URLSearchParams(filterParams);
    p.set("page", String(page));
    p.set("limit", String(limit));
    p.set("sort", sortKey);
    p.set("dir", sortDir);
    return p.toString();
  }, [filterParams, page, limit, sortKey, sortDir]);

  // Keep the address bar in step (search is "q" there).
  useEffect(() => {
    const p = new URLSearchParams(filterParams);
    const q = p.get("search");
    p.delete("search");
    if (q) p.set("q", q);
    if (page > 1) p.set("page", String(page));
    if (sortKey !== "date" || sortDir !== "desc") {
      p.set("sort", sortKey);
      p.set("dir", sortDir);
    }
    const next = p.toString();
    lastUrl.current = next;
    if (next !== searchParams.toString()) router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when our own state changes
  }, [filterParams, page, sortKey, sortDir]);

  // The address bar changed from outside (sidebar "Orders", a dashboard link, Back): follow it.
  const lastUrl = useRef(null);
  useEffect(() => {
    const cur = searchParams.toString();
    if (lastUrl.current === null || cur === lastUrl.current) return;
    lastUrl.current = cur;
    const get = (k, d = "") => (searchParams.get(k) || d).trim() || d;
    const v = get("view");
    setSearch(get("q"));
    setDebouncedSearch(get("q"));
    setStatus(get("status", "all"));
    setPaymentStatus(get("paymentStatus", "all"));
    setCustomerConfirm(get("customerConfirm", "all"));
    setOrigin(get("origin", "all"));
    setTag(get("tag"));
    setDebouncedTag(get("tag").toLowerCase());
    setDateFrom(get("from"));
    setDateTo(get("to"));
    setView(VIEW_LABELS[v] ? v : "all");
    setProductId(get("productId"));
    setPage(Math.max(1, Number(get("page", "1")) || 1));
    setSortKey(get("sort", "date"));
    setSortDir(get("dir", "desc") === "asc" ? "asc" : "desc");
  }, [searchParams]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders?${queryString}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setOrders([]);
        return;
      }
      setOrders(json.orders || []);
      setTotal(json.total ?? 0);
      setTotalPages(json.totalPages ?? 1);
      if (json.views) setViews(json.views);
      setProductFilter(json.productFilter || null);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    if (prefsReady) load();
  }, [load, prefsReady]);

  // "/" jumps to search from anywhere on the page.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const syncAllLiveOrders = useCallback(async () => {
    const ok = window.confirm(
      "Update all live courier orders?\n\nChecks PostEx + Run Courier tracking and auto-marks Delivered / Returned when the courier confirms."
    );
    if (!ok) return;
    setLiveSyncBusy(true);
    setLiveSyncSummary(null);
    setLiveSyncProgress("Checking courier tracking…");
    try {
      const res = await fetch("/api/orders/sync-live", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 120 }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.error || "Live sync failed");
        return;
      }
      setLiveSyncSummary(json);
      const parts = [];
      if (json.scanned != null) parts.push(`${json.scanned} checked`);
      if (json.okCount) parts.push(`${json.okCount} refreshed`);
      if (json.syncedCount) parts.push(`${json.syncedCount} status updated`);
      if (json.failCount) parts.push(`${json.failCount} failed`);
      toast.success(parts.join(" · ") || "Done");
      await load();
    } catch {
      toast.error("Network error while updating live orders");
    } finally {
      setLiveSyncProgress("");
      setLiveSyncBusy(false);
    }
  }, [load]);

  function selectView(key) {
    setView(key);
    if (key !== "all") {
      setStatus("all");
      setPaymentStatus("all");
      setCustomerConfirm("all");
    }
    if (key === "today" || key === "needsAttention") {
      setDateFrom("");
      setDateTo("");
    }
  }
  const leaveView = (setter) => (next) => {
    setter(next);
    if (next !== "all") setView("all");
  };
  function clearAll() {
    setSearch("");
    setStatus("all");
    setPaymentStatus("all");
    setCustomerConfirm("all");
    setOrigin("all");
    setTag("");
    setDateFrom("");
    setDateTo("");
  }
  function onSortChange(key) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "customer" ? "asc" : "desc");
    }
  }
  const clearProductFilter = useCallback(() => {
    setProductId("");
    setProductFilter(null);
  }, []);

  function exportCsv() {
    const qs = filterParams.toString();
    window.open(`/api/orders/export${qs ? `?${qs}` : ""}`, "_blank", "noopener,noreferrer");
  }

  const activeMore = MORE_VIEWS.find((v) => v.key === view);
  const sortInfo = SORTS.find((s) => s.key === sortKey) || SORTS[0];
  const stuck = views.stuck || 0;

  return (
    <div className="orders-polaris op-page -mx-4 -my-5 min-h-[calc(100vh-3.5rem)] min-w-0 overflow-x-hidden px-4 py-5 md:-mx-6 md:-my-6 md:px-6 md:py-6">
      <header className="op-head">
        <h1 className="op-title">Orders</h1>
        <div className="op-head-actions">
          <button type="button" onClick={exportCsv} className="op-btn op-btn-secondary" title="Download the orders that match your filters">
            Export
          </button>
          <button
            type="button"
            disabled={liveSyncBusy}
            onClick={() => void syncAllLiveOrders()}
            className="op-btn op-btn-secondary"
            title="Refresh PostEx + Run Courier tracking for all in-transit orders and auto-set Delivered / Returned"
            aria-label={liveSyncProgress || "Update courier status"}
          >
            <RefreshCw size={14} aria-hidden className={liveSyncBusy ? "op-spin" : undefined} />
            <span className={liveSyncProgress ? undefined : "op-wide-only"}>{liveSyncProgress || "Update courier status"}</span>
          </button>
          <Link href="/orders/new" className="op-btn op-btn-primary">
            Create order
          </Link>
        </div>
      </header>

      <OrderMetricsBar
        range={metricRange}
        onRangeChange={setMetricRange}
        onShowOrders={(r) => {
          const [a, b] = METRIC_RANGE_DATES[r] || [0, 0];
          selectView("all");
          setDateFrom(dayOffset(a));
          setDateTo(dayOffset(b));
        }}
      />

      {liveSyncSummary ? (
        <div className="op-banner">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="op-banner-title">Courier status updated</p>
              <p className="op-muted" style={{ margin: "4px 0 0" }}>
                Checked {liveSyncSummary.scanned ?? 0} · refreshed {liveSyncSummary.okCount ?? 0} · status changed {liveSyncSummary.syncedCount ?? 0} · failed{" "}
                {liveSyncSummary.failCount ?? 0}
              </p>
            </div>
            <button type="button" className="op-btn op-btn-secondary op-btn-sm" onClick={() => setLiveSyncSummary(null)}>
              Dismiss
            </button>
          </div>
          {(liveSyncSummary.results || []).some((r) => r.orderStatusSynced) ? (
            <ul className="op-banner-list">
              {(liveSyncSummary.results || [])
                .filter((r) => r.orderStatusSynced)
                .slice(0, 40)
                .map((r) => (
                  <li key={r.orderId}>
                    <strong>{r.orderNumber}</strong> → {r.orderStatusSynced.to || r.orderStatusSynced}
                    {r.status ? <span className="op-muted"> ({r.status})</span> : null}
                  </li>
                ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {productId ? (
        <div className="op-banner flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="op-banner-title">Showing orders with one product</p>
            <p style={{ margin: "2px 0 0", fontSize: 13, fontWeight: 550 }}>
              {productFilter?.name || "Selected product"}
              {productFilter?.articleNo ? <span className="op-muted"> ({productFilter.articleNo})</span> : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/catalog/products/${productId}`} className="op-btn op-btn-secondary">
              Open product
            </a>
            <button type="button" onClick={clearProductFilter} className="op-btn op-btn-secondary">
              Show all products
            </button>
          </div>
        </div>
      ) : null}

      <div className="op-card op-index">
        <div className="op-index-top">
          <div className="op-vtabs" role="tablist" aria-label="Order views">
            {TABS.map((v) => {
              const count = views[v.key];
              return (
                <button
                  key={v.key}
                  type="button"
                  role="tab"
                  aria-selected={view === v.key}
                  onClick={() => selectView(v.key)}
                  className="op-vtab"
                  title={v.hint}
                >
                  {v.label}
                  {v.key !== "all" && count ? <span className="op-vtab-n">{count.toLocaleString()}</span> : null}
                </button>
              );
            })}
            {activeMore ? (
              <button type="button" role="tab" aria-selected className="op-vtab" title={activeMore.hint} onClick={() => selectView(activeMore.key)}>
                {activeMore.label}
                {views[activeMore.key] ? <span className="op-vtab-n">{views[activeMore.key].toLocaleString()}</span> : null}
              </button>
            ) : null}
            <OpPopover
              className="op-vtab op-vtab-more"
              label={
                <>
                  More views
                  {stuck && view !== "stuck" ? <span className="op-vtab-alert" title={`${stuck} parcels stuck with the courier`} /> : null}
                  <ChevronDown size={14} aria-hidden />
                </>
              }
              width={260}
            >
              {(close) => (
                <ul className="op-menu">
                  {MORE_VIEWS.map((v) => (
                    <li key={v.key}>
                      <button
                        type="button"
                        className="op-menu-item op-menu-2"
                        aria-pressed={view === v.key}
                        onClick={() => {
                          selectView(v.key);
                          close();
                        }}
                      >
                        <span>
                          {v.label}
                          <span className="op-menu-hint">{v.hint}</span>
                        </span>
                        <span className={`op-menu-n${v.key === "stuck" && views[v.key] ? " is-alert" : ""}`}>{(views[v.key] || 0).toLocaleString()}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </OpPopover>
          </div>

          <div className="op-index-tools">
            <OpPopover
              className="op-btn op-btn-secondary op-icon-btn"
              ariaLabel="Sort orders"
              title={`Sorted by ${sortInfo.label.toLowerCase()}, ${sortInfo.dirs[sortDir === "desc" ? 0 : 1].toLowerCase()}`}
              label={<ArrowUpDown size={15} aria-hidden />}
              align="right"
              width={230}
            >
              <div className="op-pop-body">
                <p className="op-pop-title">Sort by</p>
                {SORTS.map((s) => (
                  <label key={s.key} className="op-radio">
                    <input type="radio" name="op-sort" checked={sortKey === s.key} onChange={() => onSortChange(s.key)} />
                    {s.label}
                  </label>
                ))}
                <div className="op-pop-sep" />
                {["desc", "asc"].map((d, i) => (
                  <button key={d} type="button" className="op-menu-item" aria-pressed={sortDir === d} onClick={() => setSortDir(d)}>
                    {sortInfo.dirs[i]}
                  </button>
                ))}
              </div>
            </OpPopover>
            <span ref={columnsBtnRef}>
              <OpPopover
                className="op-btn op-btn-secondary op-icon-btn"
                ariaLabel="Choose columns"
                title="Choose columns"
                label={<Columns3 size={15} aria-hidden />}
                align="right"
                width={400}
              >
                <div className="op-pop-body">
                  <p className="op-pop-title">Columns</p>
                  <div className="op-col-list">
                    {ORDER_COLUMNS.map((c) => (
                      <label key={c.id} className="op-check">
                        <input
                          type="checkbox"
                          disabled={c.always}
                          checked={c.always || columns.includes(c.id)}
                          onChange={(e) => setColumns((cur) => (e.target.checked ? [...cur, c.id] : cur.filter((x) => x !== c.id)))}
                        />
                        {c.label}
                      </label>
                    ))}
                  </div>
                  <div className="op-pop-sep" />
                  <label className="op-check">
                    <input type="checkbox" checked={fit} onChange={(e) => setFit(e.target.checked)} />
                    <span>
                      Fit to screen
                      <span className="op-menu-hint">Hide what doesn&apos;t fit instead of scrolling sideways</span>
                    </span>
                  </label>
                  <button type="button" className="op-link-btn" onClick={() => setColumns(DEFAULT_COLUMNS)}>
                    Reset columns
                  </button>
                </div>
              </OpPopover>
            </span>
          </div>
        </div>

        <OrderFilters
          ref={searchRef}
          search={search}
          onSearchChange={setSearch}
          onSearchEnter={() => {
            if (!loading && orders.length === 1 && debouncedSearch === search.trim()) router.push(`/orders/${orders[0].id}`);
          }}
          status={status}
          onStatusChange={leaveView(setStatus)}
          paymentStatus={paymentStatus}
          onPaymentStatusChange={leaveView(setPaymentStatus)}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          tag={tag}
          onTagChange={setTag}
          customerConfirm={customerConfirm}
          onCustomerConfirmChange={leaveView(setCustomerConfirm)}
          origin={origin}
          onOriginChange={leaveView(setOrigin)}
          onClearAll={clearAll}
        />

        {debouncedSearch && !loading && looksLikeProductTitleSearch(debouncedSearch) ? (
          <p className="op-onematch">
            Product search — showing every matching order across all statuses (delivered, unfulfilled,
            returned, cancelled…). Payment and fulfillment are in the table columns.
            {total > 0 ? ` ${total} match${total === 1 ? "" : "es"}.` : ""}
          </p>
        ) : debouncedSearch && !loading && orders.length === 1 && debouncedSearch === search.trim() ? (
          <p className="op-onematch">
            One match. Press <kbd className="op-kbd">Enter</kbd> to open {orders[0].orderNumber}.
          </p>
        ) : null}

        <OrdersTable
          orders={orders}
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
          sortKey={sortKey}
          sortDir={sortDir}
          onSortChange={onSortChange}
          loading={loading}
          onOrdersChanged={load}
          searchQuery={debouncedSearch}
          columns={columns}
          fit={fit}
          onShowColumns={() => columnsBtnRef.current?.querySelector("button")?.click()}
          selectionKey={[view, status, paymentStatus, customerConfirm, origin, dateFrom, dateTo, debouncedTag, debouncedSearch, productId].join("|")}
        />
      </div>
    </div>
  );
}
