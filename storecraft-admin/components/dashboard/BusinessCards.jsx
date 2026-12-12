/**
 * Second row: money (COD cash flow), deliveries (courier outcome) and the visitor funnel.
 */
"use client";

import Link from "next/link";
import { Card, Delta, Skeleton, money, num, pct } from "./ui";

function Stat({ label, value, sub, delta, inverse, loading }) {
  return (
    <div className="min-w-0">
      <div className="dsh-label">{label}</div>
      {loading ? (
        <Skeleton className="mt-1.5 h-5 w-20" />
      ) : (
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2">
          <span className="tnum text-[17px] font-semibold" style={{ color: "var(--d-text)" }}>{value}</span>
          <Delta value={delta} inverse={inverse} />
        </div>
      )}
      {sub ? <div className="dsh-sub mt-0.5 text-[12px]">{sub}</div> : null}
    </div>
  );
}

/** Two-part bar with a 2px surface gap between segments. */
function SplitBar({ parts }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  if (!total) return <div className="dsh-meter h-2" />;
  return (
    <div className="flex h-2 w-full gap-[2px] overflow-hidden rounded">
      {parts.map((p) =>
        p.value > 0 ? (
          <span key={p.label} title={`${p.label}: ${p.text}`} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
        ) : null
      )}
    </div>
  );
}

function Legend({ items }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px]" style={{ color: "var(--d-sub)" }}>
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm" style={{ background: i.color }} aria-hidden />
          {i.label} <b className="tnum font-semibold" style={{ color: "var(--d-text)" }}>{i.text}</b>
        </span>
      ))}
    </div>
  );
}

export function MoneyCard({ data, loading }) {
  if (data.financialsHidden) return null;
  const collected = Number(data.periodCollected) || 0;
  const toCollect = Number(data.periodToCollect) || 0;
  const coverage = data.profitCostCoverage;
  return (
    <Card title="Money" subtitle={`Orders placed in ${String(data.range?.label || "this period").toLowerCase()}`}>
      <div className="dsh-label">Collected so far</div>
      {loading ? (
        <Skeleton className="mt-1.5 h-7 w-32" />
      ) : (
        <div className="tnum mt-0.5 text-[24px] font-semibold tracking-[-0.01em]" style={{ color: "var(--d-text)" }}>
          {money(collected)}
        </div>
      )}
      <div className="mt-3">
        <SplitBar
          parts={[
            { label: "Collected", value: collected, text: money(collected), color: "var(--d-series)" },
            { label: "Still to collect", value: toCollect, text: money(toCollect), color: "var(--d-seq-1)" },
          ]}
        />
        <Legend
          items={[
            { label: "Collected", text: money(collected), color: "var(--d-series)" },
            { label: "Still to collect", text: money(toCollect), color: "var(--d-seq-1)" },
          ]}
        />
      </div>
      <p className="dsh-sub mt-2 text-[12px]">
        Collected = paid online, cash received on delivered parcels, and advances. Still to collect is cash on
        delivery not received yet ({num(data.unpaidOrdersPeriod)} orders).
      </p>
      <div className="mt-4 grid grid-cols-2 gap-4 border-t pt-4" style={{ borderColor: "var(--d-border)" }}>
        <Stat
          label="Gross profit"
          value={data.profitCostCoverage ? money(data.totalProfit) : "—"}
          delta={data.profitCostCoverage ? data.profitGrowth : null}
          sub={
            data.profitCostCoverage && data.profitMargin != null
              ? `${pct(data.profitMargin)} margin${coverage != null && coverage < 100 ? ` · cost known for ${pct(coverage, 0)} of sales` : ""}`
              : "Add cost prices to see profit"
          }
          loading={loading}
        />
        <Stat
          label="Cancelled"
          value={num(data.cancelledOrdersPeriod)}
          sub={data.cancelRate != null ? `${pct(data.cancelRate)} of orders` : null}
          loading={loading}
        />
      </div>
    </Card>
  );
}

export function DeliveryCard({ data, loading }) {
  const delivered = Number(data.ordersDelivered) || 0;
  const returned = Number(data.ordersReturned) || 0;
  const okColor = "var(--d-ok)";
  const badColor = "var(--d-crit)";
  return (
    <Card
      title="Deliveries"
      subtitle="Parcels the courier handled in this period"
      action={<Link href="/orders?status=shipped" className="dsh-link">In transit</Link>}
    >
      <div className="dsh-label">Delivered successfully</div>
      {loading ? (
        <Skeleton className="mt-1.5 h-7 w-24" />
      ) : (
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className="tnum text-[24px] font-semibold tracking-[-0.01em]" style={{ color: "var(--d-text)" }}>
            {data.deliveryRatio == null ? "—" : pct(data.deliveryRatio)}
          </span>
          <span className="dsh-sub">of parcels that reached an end</span>
        </div>
      )}
      <div className="mt-3">
        <SplitBar
          parts={[
            { label: "Delivered", value: delivered, text: num(delivered), color: okColor },
            { label: "Returned", value: returned, text: num(returned), color: badColor },
          ]}
        />
        <Legend
          items={[
            { label: "Delivered", text: num(delivered), color: okColor },
            { label: "Returned", text: num(returned), color: badColor },
          ]}
        />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 border-t pt-4" style={{ borderColor: "var(--d-border)" }}>
        <Stat label="Sent out" value={num(data.ordersDispatched)} sub="Shipped, delivered or returned" loading={loading} />
        <Stat
          label="Return rate"
          value={data.returnRatio == null ? "—" : pct(data.returnRatio)}
          sub={data.returnRatio != null && data.returnRatio >= 15 ? "High — confirm COD orders by phone first" : "Lower is better"}
          loading={loading}
        />
      </div>
      {data.stuckShipped ? (
        <Link
          href="/orders?status=shipped"
          className="dsh-warn mt-4 flex items-start gap-2 rounded-lg px-3 py-2 text-[12.5px] leading-[18px] no-underline"
        >
          <span aria-hidden>!</span>
          <span>
            {num(data.stuckShipped)} {data.stuckShipped === 1 ? "parcel has" : "parcels have"} been “shipped” for
            more than 10 days. Update them so these numbers stay right.
          </span>
        </Link>
      ) : null}
    </Card>
  );
}

const FUNNEL_SHADES = ["var(--d-seq-3)", "var(--d-seq-4)", "var(--d-seq-5)", "var(--d-seq-6)", "var(--d-ok)"];

export function FunnelCard({ funnel, repeat, loading }) {
  const steps = Array.isArray(funnel) ? funnel : [];
  const top = Math.max(1, ...steps.map((s) => s.value || 0));
  const visitors = steps[0]?.value || 0;
  return (
    <Card title="From visit to delivery" subtitle="Where shoppers drop off">
      {loading && !steps.length ? (
        <div className="space-y-4 py-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      ) : (
        <ol className="space-y-3">
          {steps.map((s, i) => {
            const prev = i > 0 ? steps[i - 1].value : null;
            const stepRate = prev && s.value <= prev ? (s.value / prev) * 100 : null;
            return (
              <li key={s.key}>
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span style={{ color: "var(--d-text)" }}>{s.label}</span>
                  <span className="flex items-baseline gap-2">
                    {stepRate != null ? (
                      <span className="tnum text-[12px]" style={{ color: "var(--d-sub)" }}>
                        {pct(stepRate)} of previous
                      </span>
                    ) : null}
                    <b className="tnum w-14 text-right font-semibold" style={{ color: "var(--d-text)" }}>{num(s.value)}</b>
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded" style={{ background: "var(--d-subdued)" }}>
                  <div
                    className="h-2 rounded"
                    style={{ width: `${Math.max(s.value ? 1.5 : 0, ((s.value || 0) / top) * 100)}%`, background: FUNNEL_SHADES[i] || FUNNEL_SHADES[3] }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {!loading && !visitors && steps.length ? (
        <p className="dsh-sub mt-3 text-[12px]">The visitor counter has no data for this period.</p>
      ) : null}
      {repeat?.identifiedOrders ? (
        <p className="mt-4 border-t pt-3 text-[12.5px]" style={{ borderColor: "var(--d-border)", color: "var(--d-sub)" }}>
          <b className="tnum font-semibold" style={{ color: "var(--d-text)" }}>{pct(repeat.rate)}</b> of orders came
          from customers who had ordered before ({num(repeat.repeatOrders)} of {num(repeat.identifiedOrders)}).
        </p>
      ) : null}
    </Card>
  );
}
