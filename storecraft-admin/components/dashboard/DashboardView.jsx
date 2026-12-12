/**
 * Admin home. Layout follows the big commerce admins (Shopify, Stripe):
 *   header (period + actions) → performance chart with metric tabs │ today + to-do
 *   → money · deliveries · funnel → location map + table │ live now
 *   → best sellers · breakdown → order times → latest orders.
 * Core numbers come from /api/dashboard; map, funnel, to-do and heatmap from
 * /api/dashboard/smart (separate so the headline numbers never wait on them).
 */
"use client";

import "@/app/orders-polaris.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { DashboardDateRange } from "./DashboardDateRange";
import { CloudinaryAlertBanner } from "./CloudinaryAlertBanner";
import { DeliveryCard, FunnelCard, MoneyCard } from "./BusinessCards";
import { GeoCard } from "./GeoCard";
import { BreakdownCard, OrderTimesCard, RecentOrdersCard, TopProductsCard } from "./ListCards";
import { LiveNowCard } from "./LiveNowCard";
import { useLivePresence } from "./LiveUsersCard";
import { PerformanceCard } from "./PerformanceCard";
import { TodayCard, TodoCard } from "./TodayAndTodo";

const emptyData = {
  todaySales: 0,
  todayOrders: 0,
  todaySalesGrowth: null,
  todayOrdersGrowth: null,
  pendingOrders: 0,
  todayVisitors: 0,
  yesterdayVisitors: 0,
  todayConversionRate: null,
  yesterdayConversionRate: null,
  periodOrders: 0,
  periodBooked: 0,
  avgOrderValue: 0,
  periodCollected: 0,
  periodToCollect: 0,
  unpaidOrdersPeriod: 0,
  cancelledOrdersPeriod: 0,
  cancelRate: null,
  periodVisitors: 0,
  periodConversionRate: null,
  monthlyRevenue: 0,
  lastMonthSameDaysRevenue: 0,
  monthlyGrowth: null,
  totalProfit: 0,
  profitMargin: null,
  profitCostCoverage: null,
  profitGrowth: null,
  ordersDispatched: 0,
  ordersDelivered: 0,
  ordersReturned: 0,
  deliveryRatio: null,
  returnRatio: null,
  stuckShipped: 0,
  orderGaps: [],
  recentOrders: [],
  salesTrend: [],
  salesTrendPrior: null,
  chartMode: "day",
  lowStockProducts: [],
  salesByCategory: [],
  paymentMethods: [],
  ordersByOrigin: [],
  topProducts: [],
  topCities: [],
  insights: [],
  range: { id: "last30", label: "Last 30 days", from: null, to: null, days: 30 },
};

function ymdLocal(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function defaultCustomWindow() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: ymdLocal(from), to: ymdLocal(to) };
}

function fmtShort(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
}

function LivePill() {
  const live = useLivePresence();
  const n = live?.liveUsers;
  return (
    <Link href="/live" className="dsh-btn" title="Open Live view: who is on the website right now">
      <span className="dsh-live-dot" aria-hidden />
      <span className="tnum">{n == null ? "…" : n}</span>
      <span style={{ color: "var(--d-sub)", fontWeight: 500 }}>on the website</span>
    </Link>
  );
}

export function DashboardView() {
  const customDefaults = useMemo(() => defaultCustomWindow(), []);
  const [rangeId, setRangeId] = useState("last30");
  const [customFrom, setCustomFrom] = useState(customDefaults.from);
  const [customTo, setCustomTo] = useState(customDefaults.to);
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [smart, setSmart] = useState(null);
  const [smartLoading, setSmartLoading] = useState(true);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    params.set("range", rangeId);
    if (rangeId === "custom") {
      if (customFrom) params.set("from", customFrom);
      if (customTo) params.set("to", customTo);
    }
    return params.toString();
  }, [rangeId, customFrom, customTo]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/dashboard?${queryString}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Could not load the dashboard.");
        setData(emptyData);
        return;
      }
      setData({ ...emptyData, ...json.data });
      setUpdatedAt(new Date());
    } catch {
      setError("Could not load the dashboard. Check the internet connection and refresh.");
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    let cancelled = false;
    setSmartLoading(true);
    fetch(`/api/dashboard/smart?${queryString}`, { credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setSmart(json.success ? json.data : null);
      })
      .catch(() => {
        if (!cancelled) setSmart(null);
      })
      .finally(() => {
        if (!cancelled) setSmartLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queryString]);

  const onRangeChange = ({ rangeId: nextId, from, to }) => {
    setRangeId(nextId);
    if (nextId === "custom") {
      if (from) setCustomFrom(from);
      if (to) setCustomTo(to);
    }
  };

  const rangeLabel = data.range?.label || "Last 30 days";
  const gaps = Array.isArray(data.orderGaps) ? data.orderGaps : [];
  const compare = data.priorWindow ? `compared with ${fmtShort(data.priorWindow.from)} – ${fmtShort(data.priorWindow.to)}` : null;
  const updated = updatedAt
    ? updatedAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }).toLowerCase()
    : null;

  return (
    <div className="dsh -mx-4 -my-5 min-h-[calc(100vh-3.5rem)] px-4 py-5 md:-mx-6 md:-my-6 md:px-6 md:py-6">
      <div className="mx-auto max-w-[1320px] space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3 pb-1">
          <div className="min-w-0">
            <h1 className="text-[20px] font-[650] leading-6 tracking-[-0.01em]" style={{ color: "var(--d-text)" }}>
              Overview
            </h1>
            <p className="dsh-sub mt-1">
              {rangeLabel}
              {compare ? `, ${compare}` : ""}
              {updated ? <span className="hidden sm:inline"> · Updated {updated}</span> : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LivePill />
            <DashboardDateRange
              rangeId={rangeId}
              from={customFrom}
              to={customTo}
              onChange={onRangeChange}
              loading={loading}
            />
            <Link href="/catalog/products/new" className="dsh-btn hidden md:inline-flex">
              Add product
            </Link>
            <Link href="/invoices/new" className="dsh-btn dsh-btn-primary">
              <Plus className="h-4 w-4" aria-hidden /> New sale
            </Link>
          </div>
        </div>

        {error ? (
          <div className="dsh-card flex items-center justify-between gap-3 px-4 py-3 text-[13px]" style={{ borderColor: "var(--d-crit)", color: "var(--d-text)" }}>
            <span>{error}</span>
            <button type="button" className="dsh-btn" onClick={loadDashboard}>
              Try again
            </button>
          </div>
        ) : null}

        <CloudinaryAlertBanner />

        {gaps.length && !data.financialsHidden ? (
          <div className="dsh-card dsh-warn px-4 py-3 text-[13px]" style={{ borderColor: "transparent" }}>
            <b>Some days have no orders recorded:</b> {gaps.map((g) => `${g.label} (${g.days} days)`).join(", ")}. The
            totals for {rangeLabel.toLowerCase()} will look lower than real sales. Those orders are probably still in
            the old database.
          </div>
        ) : null}

        {/* Main column: performance, money, deliveries, location. Side: today, to-do, live. */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-4">
            <PerformanceCard data={data} loading={loading} />
            <div className={`grid grid-cols-1 gap-4 ${data.financialsHidden ? "" : "md:grid-cols-2"}`}>
              <MoneyCard data={data} loading={loading} />
              <DeliveryCard data={data} loading={loading} />
            </div>
            <GeoCard
              map={smart?.map}
              loading={smartLoading}
              financialsHidden={data.financialsHidden}
              rangeLabel={rangeLabel}
              queryString={queryString}
            />
            {/* On phones and tablets, live visitors sit after the main numbers. */}
            <div className="xl:hidden">
              <LiveNowCard />
            </div>
          </div>
          <div className="order-first grid min-w-0 grid-cols-1 content-start gap-4 md:grid-cols-2 xl:order-none xl:grid-cols-1">
            <TodayCard data={data} loading={loading} />
            <TodoCard
              actions={smart?.actions}
              lowStock={data.lowStockProducts}
              insights={data.insights}
              loading={smartLoading}
            />
            <div className="hidden xl:block">
              <LiveNowCard />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <TopProductsCard products={data.topProducts} financialsHidden={data.financialsHidden} rangeLabel={rangeLabel} />
          <FunnelCard funnel={smart?.funnel} repeat={smart?.repeat} loading={smartLoading} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <BreakdownCard data={data} />
          <OrderTimesCard heatmap={smart?.heatmap} rangeLabel={rangeLabel} />
        </div>

        <RecentOrdersCard orders={data.recentOrders} financialsHidden={data.financialsHidden} />
      </div>
    </div>
  );
}
