/**
 * Main performance card (Shopify / Stripe style): pick a metric from the row of
 * tabs, see it over time against the previous period of the same length.
 */
"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Delta, Skeleton, change, money, moneyShort, num, pct } from "./ui";

const METRICS = [
  {
    key: "sales",
    label: "Sales",
    help: "Value of orders placed (cancelled and returned not counted)",
    money: true,
    point: (b) => b?.revenue,
    total: (d) => d.periodBooked,
    prior: (d) => d.priorPeriodBooked,
    fmt: money,
    axis: moneyShort,
  },
  {
    key: "orders",
    label: "Orders",
    help: "Orders placed (cancelled and returned not counted)",
    point: (b) => b?.orders,
    total: (d) => d.periodOrders,
    prior: (d) => d.priorPeriodOrders,
    fmt: num,
    axis: num,
  },
  {
    key: "aov",
    label: "Average order",
    help: "Sales ÷ orders",
    money: true,
    point: (b) => (b && b.orders ? b.revenue / b.orders : null),
    total: (d) => d.avgOrderValue,
    prior: (d) => d.priorAvgOrderValue,
    fmt: money,
    axis: moneyShort,
  },
  {
    key: "visitors",
    label: "Visitors",
    help: "Different people who opened the website",
    point: (b) => b?.visitors,
    total: (d) => d.periodVisitors,
    prior: (d) => d.priorPeriodVisitors,
    fmt: num,
    axis: num,
  },
  {
    key: "conversion",
    label: "Conversion rate",
    help: "Orders ÷ visitors, on days the visitor counter was running",
    point: (b) => (b && b.visitors ? (b.orders / b.visitors) * 100 : null),
    total: (d) => d.periodConversionRate,
    prior: (d) => d.priorPeriodConversionRate,
    fmt: (v) => pct(v),
    axis: (v) => `${Math.round(v * 10) / 10}%`,
  },
];

function fmtDate(key, opts = { day: "numeric", month: "short" }) {
  if (!key) return "";
  const d = new Date(`${String(key).slice(0, 10)}T12:00:00+05:00`);
  if (Number.isNaN(d.getTime())) return String(key);
  return d.toLocaleDateString("en-GB", { ...opts, timeZone: "Asia/Karachi" });
}

function ChartTip({ active, payload, metric, chartMode }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload || {};
  const cur = row.cur;
  const prev = row.prev;
  const label = chartMode === "week" ? `Week of ${fmtDate(row.date)}` : chartMode === "month" ? fmtDate(row.date, { month: "long", year: "numeric" }) : fmtDate(row.date, { weekday: "short", day: "numeric", month: "short" });
  return (
    <div className="dsh-tip min-w-[180px]">
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3 rounded" style={{ background: "var(--d-series)" }} />
          {label}
        </span>
        <b className="tnum">{cur == null ? "—" : metric.fmt(cur)}</b>
      </div>
      {row.prevDate ? (
        <div className="mt-1 flex items-center justify-between gap-4" style={{ color: "var(--d-sub)" }}>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 border-t-2 border-dashed" style={{ borderColor: "var(--d-prior)" }} />
            {chartMode === "month" ? fmtDate(row.prevDate, { month: "long", year: "numeric" }) : fmtDate(row.prevDate, { weekday: "short", day: "numeric", month: "short" })}
          </span>
          <span className="tnum">{prev == null ? "—" : metric.fmt(prev)}</span>
        </div>
      ) : null}
      {row.open ? (
        <div className="mt-1" style={{ color: "var(--d-faint)" }}>
          {chartMode === "day" ? "Today so far" : "Still in progress"}
        </div>
      ) : null}
      {metric.key === "sales" && row.orders != null ? (
        <div className="mt-1.5 border-t pt-1.5" style={{ borderColor: "var(--d-border)", color: "var(--d-sub)" }}>
          {num(row.orders)} {row.orders === 1 ? "order" : "orders"}
        </div>
      ) : null}
    </div>
  );
}

export function PerformanceCard({ data, loading }) {
  const hidden = Boolean(data.financialsHidden);
  const metrics = useMemo(() => METRICS.filter((m) => !(hidden && m.money)), [hidden]);
  const [active, setActive] = useState("sales");
  const metric = metrics.find((m) => m.key === active) || metrics[0];

  const trend = useMemo(() => (Array.isArray(data.salesTrend) ? data.salesTrend : []), [data.salesTrend]);
  const prior = useMemo(() => (Array.isArray(data.salesTrendPrior) ? data.salesTrendPrior : null), [data.salesTrendPrior]);
  const chartMode = data.chartMode || "day";
  const visitorsTracked = trend.some((b) => (b.visitors || 0) > 0);

  // The last bucket is still filling up when it contains today: draw that stretch dashed.
  const todayKey = data.todayKey;
  const lastOpen = trend.length > 1 && todayKey && String(trend[trend.length - 1].date) <= todayKey && data.range?.to && new Date(data.range.to).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }) >= todayKey;
  const rows = useMemo(
    () =>
      trend.map((b, i) => {
        const cur = metric.point(b) ?? null;
        const last = trend.length - 1;
        return {
          date: b.date,
          orders: b.orders,
          cur,
          main: lastOpen && i === last ? null : cur,
          tail: lastOpen && i >= last - 1 ? cur : null,
          prev: prior ? metric.point(prior[i]) ?? null : null,
          prevDate: prior?.[i]?.date || null,
          open: lastOpen && i === last,
        };
      }),
    [trend, prior, metric, lastOpen]
  );

  const compareLabel = data.priorWindow
    ? `${fmtDate(data.priorWindow.from)} – ${fmtDate(data.priorWindow.to)}`
    : null;
  const noVisitorData = (metric.key === "visitors" || metric.key === "conversion") && !visitorsTracked;
  const interval = rows.length > 16 ? Math.ceil(rows.length / 7) - 1 : 0;

  return (
    <section className="dsh-card overflow-hidden">
      <div role="tablist" aria-label="Choose a number to chart" className="grid grid-cols-2 border-b sm:grid-cols-3 xl:grid-cols-5" style={{ borderColor: "var(--d-border)" }}>
        {metrics.map((m) => {
          const total = m.total(data);
          const prev = m.prior(data);
          const delta = m.key === "conversion" ? data.periodConversionGrowth ?? change(total, prev) : change(total, prev);
          const selected = m.key === metric.key;
          return (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(m.key)}
              className="dsh-tab"
              title={m.help}
            >
              <span className="dsh-label block border-b border-dotted pb-0.5" style={{ borderColor: "var(--d-border-strong)", width: "fit-content" }}>
                {m.label}
              </span>
              {loading ? (
                <Skeleton className="mt-2 h-6 w-24" />
              ) : (
                <>
                  <span className="tnum mt-1 block truncate text-[20px] font-semibold leading-7 tracking-[-0.01em]" style={{ color: "var(--d-text)" }}>
                    {total == null ? "—" : m.fmt(total)}
                  </span>
                  <span className="mt-1 flex h-5 items-center gap-1.5 text-[12px]" style={{ color: "var(--d-faint)" }}>
                    {delta != null ? (
                      <>
                        <Delta value={delta} title={prev != null ? `Previous period: ${m.fmt(prev)}` : undefined} />
                        <span className="hidden truncate 2xl:inline">vs before</span>
                      </>
                    ) : (
                      "No earlier data"
                    )}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div className="px-2 pb-3 pt-4 md:px-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-2">
          <p className="dsh-sub">{metric.help}</p>
          <div className="flex items-center gap-4 text-[12px]" style={{ color: "var(--d-sub)" }}>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded" style={{ background: "var(--d-series)" }} />
              {data.range?.label || "This period"}
            </span>
            {compareLabel ? (
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: "var(--d-prior)" }} />
                {compareLabel}
              </span>
            ) : null}
          </div>
        </div>

        <div className="relative h-[260px] md:h-[300px]">
          {loading && !rows.length ? (
            <Skeleton className="h-full w-full" />
          ) : noVisitorData ? (
            <p className="dsh-sub flex h-full items-center justify-center px-6 text-center">
              The visitor counter has no data for this period yet.
            </p>
          ) : rows.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--d-grid)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(k) => (chartMode === "month" ? fmtDate(k, { month: "short" }) : fmtDate(k))}
                  tick={{ fontSize: 11, fill: "var(--d-faint)" }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--d-border)" }}
                  interval={interval}
                  minTickGap={16}
                  tickMargin={8}
                />
                <YAxis
                  tickFormatter={metric.axis}
                  tick={{ fontSize: 11, fill: "var(--d-faint)" }}
                  tickLine={false}
                  axisLine={false}
                  width={metric.money ? 64 : 40}
                  allowDecimals={metric.key === "conversion"}
                />
                <Tooltip
                  content={<ChartTip metric={metric} chartMode={chartMode} />}
                  cursor={{ stroke: "var(--d-border-strong)", strokeWidth: 1 }}
                  isAnimationActive={false}
                />
                {prior ? (
                  <Line
                    type="monotone"
                    dataKey="prev"
                    stroke="var(--d-prior)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    activeDot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                ) : null}
                <Line
                  type="monotone"
                  dataKey="main"
                  stroke="var(--d-series)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--d-surface)" }}
                  isAnimationActive={false}
                />
                {lastOpen ? (
                  <Line
                    type="monotone"
                    dataKey="tail"
                    stroke="var(--d-series)"
                    strokeWidth={2}
                    strokeDasharray="2 4"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--d-surface)" }}
                    isAnimationActive={false}
                    legendType="none"
                  />
                ) : null}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="dsh-sub flex h-full items-center justify-center">No orders in this period.</p>
          )}
        </div>
        {metric.key === "conversion" && data.conversionTrackedDays && data.range?.days && data.conversionTrackedDays < data.range.days ? (
          <p className="dsh-sub mt-1 px-2">
            Based on {data.conversionTrackedDays} of {data.range.days} days — the visitor counter was off on the other days.
          </p>
        ) : null}
      </div>
    </section>
  );
}
