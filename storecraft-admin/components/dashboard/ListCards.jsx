/**
 * Lower dashboard: best sellers, sales breakdown (category / payment / source),
 * order times heatmap and the latest orders.
 */
"use client";

import Link from "next/link";
import { useState } from "react";
import { Package } from "lucide-react";
import { DualStatusBadges } from "@/components/orders/DualStatusBadges";
import { thumbProps } from "@/lib/mediaThumb";
import { Card, CardLink, Empty, Meter, money, moneyShort, num, pct } from "./ui";

export function TopProductsCard({ products, financialsHidden, rangeLabel }) {
  const rows = Array.isArray(products) ? products : [];
  const maxUnits = Math.max(1, ...rows.map((p) => p.units || 0));
  return (
    <Card
      title="Best sellers"
      subtitle={`By units sold · ${rangeLabel}`}
      action={<CardLink href="/reports/sales">Sales report</CardLink>}
      bodyClassName="pb-1 pt-3"
    >
      {!rows.length ? (
        <div className="px-5 pb-4">
          <Empty>No sales in this period.</Empty>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="dsh-table">
            <thead>
              <tr>
                <th className="sm:w-[58%]">Product</th>
                <th className="sm:w-[22%]">Units</th>
                {!financialsHidden ? <th className="text-right">Sales</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 6).map((p) => (
                <tr key={p.id || p.name}>
                  <td className="max-w-0">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border"
                        style={{ borderColor: "var(--d-border)", background: "var(--d-subdued)" }}
                      >
                        {p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img {...thumbProps(p.image)} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <Package className="h-4 w-4" style={{ color: "var(--d-faint)" }} aria-hidden />
                        )}
                      </span>
                      {p.id ? (
                        <Link
                          href={`/catalog/products/${p.id}`}
                          className="truncate font-medium hover:underline"
                          style={{ color: "var(--d-text)" }}
                          title={p.name}
                        >
                          {p.name}
                        </Link>
                      ) : (
                        <span className="truncate font-medium" style={{ color: "var(--d-text)" }} title={p.name}>
                          {p.name}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="tnum w-8 text-right">{num(p.units)}</span>
                      <div className="hidden flex-1 sm:block">
                        <Meter value={p.units} max={maxUnits} />
                      </div>
                    </div>
                  </td>
                  {!financialsHidden ? <td className="tnum whitespace-nowrap text-right">{money(p.revenue)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** Ranked bars — one colour, ordered biggest first. */
function Ranked({ rows, valueLabel }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate" style={{ color: "var(--d-text)" }}>{r.label}</span>
            <span className="flex shrink-0 items-baseline gap-2">
              <span className="tnum text-[12px]" style={{ color: "var(--d-sub)" }}>{valueLabel(r)}</span>
              <b className="tnum w-12 text-right font-semibold" style={{ color: "var(--d-text)" }}>{pct(r.percent)}</b>
            </span>
          </div>
          <div className="mt-1.5">
            <Meter value={r.value} max={max} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BreakdownCard({ data }) {
  const hidden = Boolean(data.financialsHidden);
  const originTotal = (data.ordersByOrigin || []).reduce((s, r) => s + r.count, 0) || 1;
  const tabs = [
    !hidden && {
      key: "category",
      label: "Category",
      note: "Share of sales by product category",
      rows: (data.salesByCategory || []).map((c) => ({ label: c.name, value: c.value, percent: c.percent })),
      valueLabel: (r) => moneyShort(r.value),
    },
    {
      key: "payment",
      label: "Payment",
      note: "How customers chose to pay",
      rows: (data.paymentMethods || []).map((p) => ({ label: p.label, value: p.count, percent: p.percent })),
      valueLabel: (r) => `${num(r.value)} orders`,
    },
    {
      key: "source",
      label: "Source",
      note: "Where the order came from (ads, Google, direct…)",
      rows: (data.ordersByOrigin || []).map((o) => ({
        label: o.label,
        value: o.count,
        percent: Math.round((o.count / originTotal) * 1000) / 10,
      })),
      valueLabel: (r) => `${num(r.value)} orders`,
    },
  ].filter(Boolean);
  const withRows = tabs.filter((t) => t.rows.length);
  if (withRows.length) tabs.splice(0, tabs.length, ...withRows);
  const [active, setActive] = useState(tabs[0].key);
  const tab = tabs.find((t) => t.key === active) || tabs[0];

  return (
    <Card
      title="Sales breakdown"
      subtitle={tab.note}
      action={
        <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: "var(--d-border-strong)" }} role="tablist" aria-label="Break down by">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={t.key === tab.key}
              onClick={() => setActive(t.key)}
              className="h-7 rounded-md px-2.5 text-[12.5px] font-medium"
              style={t.key === tab.key ? { background: "var(--d-subdued)", color: "var(--d-text)", boxShadow: "inset 0 0 0 1px var(--d-border)" } : { color: "var(--d-sub)" }}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      {tab.rows.length ? <Ranked rows={tab.rows} valueLabel={tab.valueLabel} /> : <Empty>Nothing to show for this period.</Empty>}
    </Card>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HEAT = ["var(--d-subdued)", "var(--d-seq-1)", "var(--d-seq-2)", "var(--d-seq-3)", "var(--d-seq-4)", "var(--d-seq-5)", "var(--d-seq-6)"];
function hourLabel(h) {
  if (h === 0) return "12am";
  if (h === 12) return "12pm";
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

export function OrderTimesCard({ heatmap, rangeLabel }) {
  const grid = Array.isArray(heatmap) && heatmap.length === 7 ? heatmap : null;
  const [hover, setHover] = useState(null);
  if (!grid) return null;
  const max = Math.max(0, ...grid.flat());
  const total = grid.flat().reduce((s, n) => s + n, 0);
  const byHour = Array.from({ length: 24 }, (_, h) => grid.reduce((s, row) => s + (row[h] || 0), 0));
  const byDay = grid.map((row) => row.reduce((s, n) => s + n, 0));
  const peakHour = byHour.indexOf(Math.max(...byHour));
  const peakDay = byDay.indexOf(Math.max(...byDay));
  // Busiest 3-hour window, as plain advice.
  let bestStart = 0;
  let best = -1;
  for (let h = 0; h < 24; h++) {
    const v = byHour[h] + byHour[(h + 1) % 24] + byHour[(h + 2) % 24];
    if (v > best) {
      best = v;
      bestStart = h;
    }
  }
  const level = (n) => (n <= 0 || !max ? 0 : Math.min(HEAT.length - 1, 1 + Math.floor((n / max) * (HEAT.length - 1.001))));

  return (
    <Card title="When orders come in" subtitle={`Pakistan time · ${rangeLabel}`}>
      {!total ? (
        <Empty>No orders in this period.</Empty>
      ) : (
        <>
          <p className="text-[13px]" style={{ color: "var(--d-text)" }}>
            Busiest between <b>{hourLabel(bestStart)}</b> and <b>{hourLabel((bestStart + 3) % 24)}</b>, most of all on{" "}
            <b>{["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"][peakDay]}</b>.
            <span style={{ color: "var(--d-sub)" }}> Good times to post and run ads.</span>
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] table-fixed border-separate" style={{ borderSpacing: 2 }} onMouseLeave={() => setHover(null)}>
              <colgroup>
                <col style={{ width: 34 }} />
                {byHour.map((_, h) => (
                  <col key={h} />
                ))}
              </colgroup>
              <tbody>
                {grid.map((row, d) => (
                  <tr key={d}>
                    <th scope="row" className="pr-1 text-left text-[11px] font-medium" style={{ color: "var(--d-sub)" }}>
                      {DAYS[d]}
                    </th>
                    {row.map((n, h) => (
                      <td
                        key={h}
                        className="h-5 rounded-[3px]"
                        style={{
                          background: HEAT[level(n)],
                          outline: hover && hover.d === d && hover.h === h ? "2px solid var(--d-text)" : "none",
                          outlineOffset: -1,
                        }}
                        onMouseEnter={() => setHover({ d, h, n })}
                        title={`${DAYS[d]} ${hourLabel(h)}–${hourLabel((h + 1) % 24)}: ${n} orders`}
                      />
                    ))}
                  </tr>
                ))}
                <tr>
                  <td />
                  {byHour.map((_, h) => (
                    <td key={h} className="pt-1 text-center text-[10px]" style={{ color: "var(--d-faint)" }}>
                      {h % 3 === 0 ? hourLabel(h) : ""}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px]" style={{ color: "var(--d-sub)" }}>
            <span aria-live="polite">
              {hover
                ? `${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][hover.d]}, ${hourLabel(hover.h)}–${hourLabel((hover.h + 1) % 24)}: ${hover.n} ${hover.n === 1 ? "order" : "orders"}`
                : `Busiest single hour: ${hourLabel(peakHour)}`}
            </span>
            <span className="flex items-center gap-1.5">
              Fewer
              <span className="flex gap-[2px]">
                {HEAT.slice(1).map((c) => (
                  <span key={c} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: c }} />
                ))}
              </span>
              More
            </span>
          </div>
        </>
      )}
    </Card>
  );
}

function when(d) {
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return "";
  const now = new Date();
  const key = (x) => x.toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
  const time = t.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }).toLowerCase();
  if (key(t) === key(now)) return `Today, ${time}`;
  const y = new Date(now.getTime() - 86_400_000);
  if (key(t) === key(y)) return `Yesterday, ${time}`;
  return t.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
}

export function RecentOrdersCard({ orders, financialsHidden }) {
  const rows = Array.isArray(orders) ? orders : [];
  return (
    <Card title="Latest orders" action={<CardLink href="/orders">All orders</CardLink>} bodyClassName="pt-3">
      {!rows.length ? (
        <div className="px-5 pb-4">
          <Empty>No orders in this period.</Empty>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="dsh-table min-w-[640px]">
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Customer</th>
                <th>City</th>
                {!financialsHidden ? <th className="text-right">Total</th> : null}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/orders/${o.id}`} className="font-semibold hover:underline" style={{ color: "var(--d-text)" }}>
                      #{o.orderNumber}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap" style={{ color: "var(--d-sub)" }}>{when(o.date)}</td>
                  <td className="max-w-[180px] truncate">{o.customerName}</td>
                  <td style={{ color: "var(--d-sub)" }}>{o.city || "—"}</td>
                  {!financialsHidden ? <td className="tnum whitespace-nowrap text-right">{money(o.total)}</td> : null}
                  <td>
                    <DualStatusBadges orderStatus={o.status} paymentStatus={o.paymentStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
