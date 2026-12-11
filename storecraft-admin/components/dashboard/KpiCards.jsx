/**
 * Hero KPI grid — instrument panel (D1).
 * File: components/dashboard/KpiCards.jsx  (wired from DashboardView)
 *
 * Hierarchy rule: the BIG number is the glance-first figure (usually money).
 * Counts / pending sit on the secondary line.
 *
 * Colors come from theme tokens (--bg-panel, --accent-money, …) so the
 * existing html.dark / sialkot-theme toggle switches light ↔ graphite.
 */
import {
  BadgePercent,
  CalendarRange,
  CircleDollarSign,
  HandCoins,
  PackageCheck,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatAdminPrice } from "@/lib/currency";
import { AnimatedNumber } from "./AnimatedNumber";

/** @typedef {"money" | "attention" | "line"} TrendTone */

function TrendTick({ value, tone = "money", label = "vs prior" }) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const up = n >= 0;

  return (
    <div className="mt-2.5 flex items-center gap-2" title={`${up ? "+" : ""}${n}% ${label}`}>
      <span
        className="font-gauge rounded-full px-1.5 py-0.5 text-[11px] font-semibold tracking-tight"
        style={{ color: up ? "#059669" : "#dc2626", background: up ? "rgba(16,185,129,.12)" : "rgba(239,68,68,.10)" }}
      >
        <span aria-hidden>{up ? "↑" : "↓"}</span>
        {Math.abs(n).toLocaleString("en-PK", { maximumFractionDigits: 1 })}%
      </span>
      <span className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
        {label}
      </span>
    </div>
  );
}

const ACCENT = {
  money: "#c9962b",
  attention: "#d0573f",
  line: "#14b8a6",
  sky: "#0ea5e9",
  violet: "#8b5cf6",
};

function parseMoney(text) {
  const m = typeof text === "string" ? text.match(/^(Rs\.\s*)([\d,.\-]+.*)$/) : null;
  return m ? { prefix: m[1].trim(), rest: m[2] } : null;
}

function GaugeValue({ value, numeric, money = false, color }) {
  const cls = "font-gauge text-[1.65rem] font-semibold leading-none tracking-tight sm:text-[1.85rem]";
  if (numeric != null && Number.isFinite(Number(numeric))) {
    const fmt = money ? (n) => roundShow(n) : (n) => Math.round(n).toLocaleString("en-PK");
    return (
      <span className="inline-flex items-baseline gap-1.5 leading-none">
        {money ? (
          <span className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
            Rs.
          </span>
        ) : null}
        <span className={cls} style={{ color }}>
          <AnimatedNumber value={Number(numeric)} format={fmt} />
        </span>
      </span>
    );
  }
  const m = money ? parseMoney(value) : null;
  if (!m) {
    return (
      <span className={cls} style={{ color }}>
        {value}
      </span>
    );
  }
  return (
    <span className="inline-flex items-baseline gap-1.5 leading-none">
      <span className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
        {m.prefix}
      </span>
      <span className={cls} style={{ color }}>
        {m.rest}
      </span>
    </span>
  );
}

function roundShow(n) {
  return Math.max(0, Math.round(Number(n) || 0)).toLocaleString("en-PK");
}

function HeroCard({ label, value, numeric, trend, trendLabel, tone = "money", hint, money = false, icon: Icon, accent }) {
  const color = accent || ACCENT[tone] || ACCENT.line;
  const valueColor =
    tone === "attention" ? "var(--accent-attention)" : tone === "money" && money ? "var(--accent-money)" : "var(--text-primary)";

  return (
    <div className="dash-card dash-rise group overflow-hidden p-5">
      <span
        className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-[0.13] blur-2xl transition-opacity duration-300 group-hover:opacity-25"
        style={{ background: color }}
        aria-hidden
      />
      <span className="pointer-events-none absolute inset-x-5 top-0 h-[2px] rounded-b-full" style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} aria-hidden />
      <div className="flex items-center gap-2.5">
        {Icon ? (
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl"
            style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
          >
            <Icon size={15} strokeWidth={2.2} />
          </span>
        ) : null}
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--text-muted)" }}>
          {label}
        </p>
      </div>
      <div className="mt-3.5">
        <GaugeValue value={value} numeric={numeric} money={money} color={valueColor} />
      </div>
      <TrendTick value={trend} tone={tone} label={trendLabel} />
      {hint ? (
        <p className="mt-2 text-[11px] leading-snug" style={{ color: "var(--text-muted)" }}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function formatCount(n) {
  return (Number(n) || 0).toLocaleString("en-PK");
}

function formatRate(n) {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return `${Number(n).toLocaleString("en-PK", { maximumFractionDigits: 1 })}%`;
}

function GroupLabel({ children }) {
  return <p className="dash-section-title col-span-full mt-2 first:mt-0">{children}</p>;
}

export function KpiCards({ data }) {
  const d = data || {};
  const rangeLabel = d.range?.label || "period";
  const hasPrior = d.periodBookedGrowth != null;
  const priorLabel = "vs previous period";
  const trackedDays = Number(d.conversionTrackedDays) || 0;
  const rangeDays = Number(d.range?.days) || 0;
  const coverage = d.profitCostCoverage;
  const outstandingCount = (Number(d.unpaidOrdersPeriod) || 0) + (Number(d.partialOrdersPeriod) || 0);

  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      data-kpi-source="storecraft-admin/components/dashboard/KpiCards.jsx"
    >
      <GroupLabel>{rangeLabel}</GroupLabel>
      <HeroCard
        label="Sales"
        icon={TrendingUp}
        numeric={d.periodBooked}
        value={formatAdminPrice(d.periodBooked)}
        trend={hasPrior ? d.periodBookedGrowth : null}
        trendLabel={priorLabel}
        tone="money"
        money
        hint={`${formatCount(d.periodOrders)} orders booked (cancelled & returned not counted)`}
      />
      <HeroCard
        label="Average order"
        icon={Receipt}
        numeric={d.avgOrderValue}
        value={formatAdminPrice(d.avgOrderValue)}
        tone="line"
        money
        hint={`${formatCount(d.cancelledOrdersPeriod)} cancelled${
          d.cancelRate != null ? ` (${formatRate(d.cancelRate)})` : ""
        }${d.priorAvgOrderValue ? ` · previous ${formatAdminPrice(d.priorAvgOrderValue)}` : ""}`}
      />
      <HeroCard
        label="Collected"
        icon={HandCoins}
        numeric={d.periodCollected}
        value={formatAdminPrice(d.periodCollected)}
        tone="money"
        money
        hint="Paid orders + delivered COD + advances received"
      />
      <HeroCard
        label="Still to collect"
        icon={Wallet}
        numeric={d.periodToCollect}
        value={formatAdminPrice(d.periodToCollect)}
        tone="attention"
        money
        hint={`${formatCount(outstandingCount)} open orders (advance already received is subtracted)`}
      />

      <GroupLabel>This month &amp; health</GroupLabel>
      <HeroCard
        label="Sales this month"
        icon={CalendarRange}
        numeric={d.monthlyRevenue}
        value={formatAdminPrice(d.monthlyRevenue)}
        trend={d.monthlyGrowth}
        trendLabel="vs same days last month"
        tone="money"
        money
        hint={`Same days last month ${formatAdminPrice(d.lastMonthSameDaysRevenue)} · full last month ${formatAdminPrice(d.lastMonthRevenue)}`}
      />
      <HeroCard
        label="Conversion rate"
        icon={BadgePercent}
        accent="#0ea5e9"
        value={formatRate(d.periodConversionRate)}
        trend={d.periodConversionGrowth}
        trendLabel={priorLabel}
        tone="line"
        hint={
          trackedDays > 0
            ? `${formatCount(d.conversionOrders)} orders ÷ ${formatCount(d.conversionVisitors)} visitors${
                rangeDays && trackedDays < rangeDays ? ` · ${trackedDays} of ${rangeDays} days tracked` : ""
              }`
            : "No visitor data in this period"
        }
      />
      <HeroCard
        label="Gross profit"
        icon={CircleDollarSign}
        numeric={coverage == null ? null : d.totalProfit}
        value={coverage == null ? "—" : formatAdminPrice(d.totalProfit)}
        trend={coverage == null ? null : d.profitGrowth}
        trendLabel={priorLabel}
        tone="money"
        money
        hint={
          coverage == null
            ? "No paid or delivered orders yet"
            : `${formatRate(d.profitMargin)} margin · cost price known for ${formatRate(coverage)} of sales`
        }
      />
      <HeroCard
        label="Delivery success"
        icon={PackageCheck}
        accent="#10b981"
        value={formatRate(d.deliveryRatio)}
        tone={d.returnRatio != null && d.returnRatio >= 15 ? "attention" : "line"}
        hint={`${formatCount(d.ordersDelivered)} delivered · ${formatCount(d.ordersReturned)} returned${
          Number(d.stuckShipped) > 0 ? ` · ${formatCount(d.stuckShipped)} stuck in shipped` : ""
        }`}
      />
    </div>
  );
}
