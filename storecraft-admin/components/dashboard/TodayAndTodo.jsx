/**
 * Right-hand column at the top of the dashboard:
 *  - Today: today's numbers against yesterday, plus month-to-date.
 *  - To do: counts that need someone to act, each linking to the filtered list.
 */
"use client";

import Link from "next/link";
import { Boxes, CheckCircle2, ChevronRight, PackageCheck, PhoneCall, ShoppingCart, Star, Truck, Wallet } from "lucide-react";
import { Card, Delta, Skeleton, change, money, num, pct } from "./ui";

function Row({ label, value, delta, inverse, hint, loading }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <div className="text-[13px]" style={{ color: "var(--d-text)" }}>{label}</div>
        {hint ? <div className="dsh-sub text-[12px] leading-4">{hint}</div> : null}
      </div>
      {loading ? (
        <Skeleton className="h-4 w-16" />
      ) : (
        <div className="flex shrink-0 items-center gap-2">
          <span className="tnum text-[14px] font-semibold" style={{ color: "var(--d-text)" }}>{value}</span>
          <Delta value={delta} inverse={inverse} />
        </div>
      )}
    </div>
  );
}

export function TodayCard({ data, loading }) {
  const hidden = Boolean(data.financialsHidden);
  const dateLabel = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Karachi",
  });
  const y = data.yesterdaySoFar || null;
  const vs = (cur, fallback, prev) => (y ? change(cur, prev) : fallback);
  const time = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }).toLowerCase();
  return (
    <Card title="Today" subtitle={y ? `${dateLabel} · vs yesterday up to ${time}` : `${dateLabel} · vs yesterday`}>
      <div className="dsh-divide -mt-1">
        {!hidden ? (
          <Row label="Sales" value={money(data.todaySales)} delta={vs(data.todaySales, data.todaySalesGrowth, y?.sales)} loading={loading} />
        ) : null}
        <Row
          label="Orders"
          value={num(data.todayOrders)}
          delta={vs(data.todayOrders, data.todayOrdersGrowth, y?.orders)}
          hint={data.pendingOrders ? `${num(data.pendingOrders)} still to confirm` : null}
          loading={loading}
        />
        <Row
          label="Visitors"
          value={num(data.todayVisitors)}
          delta={vs(data.todayVisitors, change(data.todayVisitors, data.yesterdayVisitors), y?.visitors)}
          loading={loading}
        />
        <Row
          label="Conversion rate"
          value={data.todayConversionRate == null ? "—" : pct(data.todayConversionRate)}
          delta={vs(data.todayConversionRate, change(data.todayConversionRate, data.yesterdayConversionRate), y?.conversionRate)}
          loading={loading}
        />
        {!hidden ? (
          <Row
            label="This month so far"
            value={money(data.monthlyRevenue)}
            delta={data.lastMonthSameDaysRevenue ? data.monthlyGrowth : null}
            hint={data.lastMonthSameDaysRevenue ? `Same days last month: ${money(data.lastMonthSameDaysRevenue)}` : null}
            loading={loading}
          />
        ) : null}
      </div>
    </Card>
  );
}

const TONE_DOT = {
  alert: "var(--d-crit)",
  warn: "#e0a100",
  good: "var(--d-ok)",
  info: "var(--d-series)",
};

const ICON = {
  confirm: PhoneCall,
  advance: Wallet,
  ship: PackageCheck,
  stuck: Truck,
  carts: ShoppingCart,
  reviews: Star,
  stock: Boxes,
};

const GROUPS = [
  { id: "today", label: "Do today" },
  { id: "follow", label: "Follow up" },
  { id: "later", label: "When you have time" },
];

const s = (n, one, many) => (n === 1 ? one : many);
/** Count-first wording per to-do; falls back to the API label. */
const PHRASE = {
  confirm: (n) => s(n, "order to confirm with the customer", "orders to confirm with the customer"),
  advance: (n) => s(n, "order waiting for the booking advance", "orders waiting for the booking advance"),
  ship: (n) => s(n, "order ready to pack and send", "orders ready to pack and send"),
  stuck: (n) => s(n, "parcel shipped 10+ days ago, not marked delivered", "parcels shipped 10+ days ago, not marked delivered"),
  carts: (n) => s(n, "abandoned cart to follow up on WhatsApp", "abandoned carts to follow up on WhatsApp"),
  reviews: (n) => s(n, "delivered order to ask for a review", "delivered orders to ask for a review"),
  stock: (n) => s(n, "product low on stock", "products low on stock"),
};
const DONE = {
  confirm: "confirmations",
  advance: "advances",
  ship: "packing",
  stuck: "parcels",
  carts: "abandoned carts",
  reviews: "reviews",
  stock: "stock",
};

const ageText = (d) => (d == null ? null : d === 0 ? "oldest from today" : `oldest waiting ${d} ${d === 1 ? "day" : "days"}`);

/** Money in these orders and how long the oldest has waited; else the how-to hint. */
function RowHint({ r, late }) {
  const value = r.value ? `${money(r.value)} in these orders` : null;
  const age = ageText(r.oldestDays);
  if (!value && !age) return r.hint ? <span className="dsh-sub block text-[12px] leading-4">{r.hint}</span> : null;
  return (
    <span className="dsh-sub block text-[12px] leading-4">
      {value}
      {value && age ? " · " : null}
      {age ? <span style={late ? { color: "var(--d-crit)", fontWeight: 500 } : undefined}>{age}</span> : null}
    </span>
  );
}

function TodoRow({ r }) {
  const Icon = ICON[r.key] || ChevronRight;
  const urgent = r.tone === "alert" || (r.oldestDays != null && r.oldestDays >= 3 && r.group === "today");
  return (
    <li>
      <Link href={r.href} className="dsh-row dsh-row-link dsh-todo-row" title={r.hint || undefined}>
        <span className="dsh-todo-icon" data-tone={urgent ? "alert" : r.tone} aria-hidden>
          <Icon className="h-[15px] w-[15px]" strokeWidth={1.9} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium leading-[18px]" style={{ color: "var(--d-text)" }}>
            <span className="tnum font-semibold">{num(r.count)}</span> {PHRASE[r.key] ? PHRASE[r.key](r.count) : r.label}
          </span>
          <RowHint r={r} late={r.oldestDays != null && r.oldestDays >= 3} />
        </span>
        <ChevronRight className="h-4 w-4 shrink-0" style={{ color: "var(--d-faint)" }} aria-hidden />
      </Link>
    </li>
  );
}

export function TodoCard({ actions, lowStock, insights, loading }) {
  const list = Array.isArray(actions) ? actions : [];
  const rows = [
    ...list,
    ...(lowStock?.length
      ? [
          {
            key: "stock",
            group: "later",
            label: "Products low on stock",
            count: lowStock.length,
            href: "/reports/stock",
            tone: "warn",
            hint: lowStock
              .slice(0, 2)
              .map((p) => `${p.name} (${p.quantity} left)`)
              .join(", "),
          },
        ]
      : []),
  ].map((r) => (r.key === "stock" ? { ...r, value: null, oldestDays: null } : r));
  const open = rows.filter((r) => r.count > 0);
  const done = rows.filter((r) => !r.count);
  const todayRows = open.filter((r) => (r.group || "today") === "today");
  const todayCount = todayRows.reduce((a, r) => a + (r.count || 0), 0);
  const todayValue = todayRows.reduce((a, r) => a + (r.value || 0), 0);
  const subtitle = !open.length
    ? undefined
    : todayCount
      ? [`${num(todayCount)} ${s(todayCount, "order needs", "orders need")} you today`, todayValue ? money(todayValue) : null].filter(Boolean).join(" · ")
      : "No orders waiting on you today";
  // Notes that are not already a to-do row above (pending / stuck parcels are).
  const notes = (Array.isArray(insights) ? insights : []).filter(
    (n) => n.tone !== "info" && !/still pending|been "shipped"/i.test(n.text)
  );

  return (
    <Card title="To do" subtitle={subtitle}>
      {loading && !rows.length ? (
        <div className="space-y-3 py-1">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ) : (
        <>
          {open.length ? (
            <div className="-mt-1 space-y-3">
              {GROUPS.map((g) => {
                const inGroup = open.filter((r) => (r.group || "today") === g.id);
                if (!inGroup.length) return null;
                return (
                  <section key={g.id} aria-label={g.label}>
                    <p className="dsh-label mb-0.5">{g.label}</p>
                    <ul>
                      {inGroup.map((r) => (
                        <TodoRow key={r.key} r={r} />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : (
            <p className="dsh-sub py-2">Nothing waiting. Everything is up to date.</p>
          )}
          {done.length ? (
            <p className="dsh-sub mt-3 flex items-start gap-1.5 text-[12px] leading-4">
              <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" style={{ color: "var(--d-ok)" }} aria-hidden />
              <span>All clear: {done.map((r) => DONE[r.key] || r.label).join(", ")}.</span>
            </p>
          ) : null}
          {notes.length ? (
            <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--d-border)" }}>
              <p className="dsh-label mb-1.5">Worth checking</p>
              <ul className="space-y-1.5">
                {notes.slice(0, 3).map((n, i) => (
                  <li key={i} className="flex gap-2 text-[12.5px] leading-[18px]" style={{ color: "var(--d-sub)" }}>
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: TONE_DOT[n.tone === "alert" ? "alert" : "warn"] }} aria-hidden />
                    <span>{n.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}
