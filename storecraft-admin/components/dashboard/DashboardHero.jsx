/**
 * Dashboard hero — greeting, Pakistan clock, live visitors, period picker,
 * today's four headline numbers and the period sales sparkline.
 */
"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { ArrowDownRight, ArrowUpRight, Eye, Percent, ShoppingBag, Wallet } from "lucide-react";
import { formatAdminPrice } from "@/lib/currency";
import { AnimatedNumber } from "./AnimatedNumber";
import { DashboardDateRange } from "./DashboardDateRange";
import { useLivePresence } from "./LiveUsersCard";

const PK_TZ = "Asia/Karachi";

function usePkClock() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0); // client clock only (avoids server/client mismatch)
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return now;
}

function greeting(now) {
  if (!now) return "Welcome back";
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: PK_TZ }).format(now));
  if (h < 5) return "Working late tonight";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const money = (n) => formatAdminPrice(n);
const count = (n) => Math.round(n).toLocaleString("en-PK");
const rate = (n) => `${n.toLocaleString("en-PK", { maximumFractionDigits: 1 })}%`;

function Trend({ value, label }) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const n = Number(value);
  const up = n >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold ${up ? "bg-emerald-400/15 text-emerald-300" : "bg-rose-400/15 text-rose-300"}`}>
      <Icon size={11} strokeWidth={2.6} />
      {Math.abs(n).toLocaleString("en-PK", { maximumFractionDigits: 1 })}%
      <span className="ml-1 font-medium text-white/45">{label}</span>
    </span>
  );
}

function Tile({ icon: Icon, label, value, format, trend, trendLabel, hint, accent, delay = 0 }) {
  return (
    <div
      className="dash-rise group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.08]"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-30 blur-2xl transition group-hover:opacity-50" style={{ background: accent }} />
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: `${accent}26`, color: accent }}>
          <Icon size={14} strokeWidth={2.3} />
        </span>
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/55">{label}</span>
      </div>
      <p className="font-gauge mt-3 text-[1.6rem] font-semibold leading-none tracking-tight text-white sm:text-[1.75rem]">
        <AnimatedNumber value={value} format={format} />
      </p>
      <div className="mt-2.5 flex min-h-[20px] flex-wrap items-center gap-2">
        <Trend value={trend} label={trendLabel} />
      </div>
      {hint ? <p className="mt-1.5 truncate text-[11px] text-white/45" title={hint}>{hint}</p> : null}
    </div>
  );
}

function SparkTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-white/15 bg-[#06161c]/95 px-2.5 py-1.5 text-[11px] text-white shadow-xl">
      <p className="text-white/50">{label}</p>
      <p className="font-gauge font-semibold">{formatAdminPrice(payload[0]?.value || 0)}</p>
      <p className="text-white/50">{payload[0]?.payload?.orders || 0} orders</p>
    </div>
  );
}

export function DashboardHero({ data, rangeId, customFrom, customTo, onRangeChange, loading }) {
  const now = usePkClock();
  const presence = useLivePresence();
  const gid = useId().replace(/:/g, "");
  const d = data || {};
  const rows = useMemo(
    () => (d.salesTrend || []).map((r) => ({ label: r.label, revenue: Number(r.revenue) || 0, orders: Number(r.orders) || 0 })),
    [d.salesTrend]
  );
  const dateText = now
    ? new Intl.DateTimeFormat("en-PK", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: PK_TZ }).format(now)
    : "";
  const timeText = now
    ? new Intl.DateTimeFormat("en-PK", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, timeZone: PK_TZ }).format(now)
    : "--:--:--";
  const liveCount = presence?.liveUsers ?? presence?.visitors?.length;

  return (
    <section className="dash-hero relative overflow-hidden rounded-[24px] border border-white/10 p-5 text-white shadow-[0_30px_80px_-35px_rgba(6,40,34,.8)] sm:p-6">
      <div className="dash-hero-bg pointer-events-none absolute inset-0" aria-hidden />
      <div className="dash-hero-grid pointer-events-none absolute inset-0" aria-hidden />

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-teal-100/70">
            Assalam-o-Alaikum · {greeting(now)}
          </p>
          <h1 className="mt-1 bg-gradient-to-r from-white via-teal-50 to-teal-200 bg-clip-text text-[26px] font-bold tracking-tight text-transparent sm:text-[30px]">
            Here’s how CrazzyCars is doing
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-white/55">
            <span>{dateText}</span>
            <span className="font-gauge rounded-md bg-white/[0.06] px-1.5 py-0.5 tabular-nums text-teal-100" suppressHydrationWarning>
              {timeText} PKT
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="#live-visitors"
            className="flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 backdrop-blur transition hover:bg-emerald-400/20"
            title="See who is on the website right now"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
            </span>
            <span className="font-gauge text-sm tabular-nums text-white">{liveCount == null ? "…" : liveCount}</span>
            on the website now
          </a>
          <DashboardDateRange variant="dark" rangeId={rangeId} from={customFrom} to={customTo} onChange={onRangeChange} loading={loading} />
        </div>
      </div>

      <div className="relative mt-6 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]">
        {/* period sales + sparkline */}
        <div className="dash-rise relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.09] to-white/[0.02] p-4 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/55">Sales · {d.range?.label || "period"}</span>
            <Trend value={d.periodBookedGrowth} label="vs period before" />
          </div>
          <p className="font-gauge mt-2 bg-gradient-to-r from-amber-100 via-amber-200 to-amber-300 bg-clip-text text-[2.1rem] font-bold leading-none tracking-tight text-transparent sm:text-[2.4rem]">
            <AnimatedNumber value={d.periodBooked} format={money} duration={1200} />
          </p>
          <p className="mt-1.5 text-[11px] text-white/50">
            <AnimatedNumber value={d.periodOrders} format={count} /> orders · about {formatAdminPrice(d.avgOrderValue)} each
          </p>
          <div className="mt-3 h-[110px] lg:h-auto lg:min-h-[110px] lg:flex-1">
            {rows.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={rows} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`hs-${gid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f6c453" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="#f6c453" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Tooltip content={<SparkTip />} cursor={{ stroke: "rgba(255,255,255,.25)", strokeDasharray: "3 3" }} />
                  <Area type="monotone" dataKey="revenue" stroke="#f6c453" strokeWidth={2} fill={`url(#hs-${gid})`} dot={false} activeDot={{ r: 3.5, fill: "#f6c453", stroke: "#06161c" }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full animate-pulse rounded-lg bg-white/[0.04]" />
            )}
          </div>
        </div>

        {/* today */}
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <Tile
            icon={Wallet}
            label="Sales today"
            value={d.todaySales}
            format={money}
            trend={d.todaySalesGrowth}
            trendLabel="vs yesterday"
            hint={Number(d.todayPaidSales) > 0 ? `${formatAdminPrice(d.todayPaidSales)} already received` : "Total of orders placed today"}
            accent="#f6c453"
            delay={60}
          />
          <Tile
            icon={ShoppingBag}
            label="Orders today"
            value={d.todayOrders}
            format={count}
            trend={d.todayOrdersGrowth}
            trendLabel="vs yesterday"
            hint={`${count(Number(d.pendingOrders) || 0)} still need a confirmation call`}
            accent="#5eead4"
            delay={120}
          />
          <Tile
            icon={Eye}
            label="Visitors today"
            value={d.todayVisitors}
            format={count}
            trend={d.todayVisitorsGrowth}
            trendLabel="vs yesterday"
            hint={`${count(Number(d.yesterdayVisitors) || 0)} people came yesterday`}
            accent="#38bdf8"
            delay={180}
          />
          <Tile
            icon={Percent}
            label="Visitors who ordered"
            value={d.todayConversionRate ?? 0}
            format={d.todayConversionRate == null ? () => "—" : rate}
            hint={`${count(Number(d.todayOrders) || 0)} orders from ${count(Number(d.todayVisitors) || 0)} visitors${
              d.yesterdayConversionRate != null ? ` · yesterday ${rate(Number(d.yesterdayConversionRate))}` : ""
            }`}
            accent="#c4b5fd"
            delay={240}
          />
        </div>
      </div>
    </section>
  );
}
