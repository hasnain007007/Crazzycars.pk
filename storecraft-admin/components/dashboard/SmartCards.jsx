/**
 * Smart dashboard cards (data: /api/dashboard/smart):
 *  ActionCenterCard  — today's to-do with counts + one-tap links
 *  PakistanOrdersMap — city bubbles sized by orders, coloured by delivery success
 *  SalesFunnelCard   — visitors → cart → checkout → ordered → delivered (+ repeat buyers)
 *  OrderHeatmapCard  — when customers order (weekday × hour, Pakistan time)
 */
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatAdminPrice } from "@/lib/currency";
import { projectToMap } from "@/lib/pkGeo";
import { PK_PROVINCES } from "@/lib/pkProvinces";

const panel = "dash-card p-5";
const title = { color: "var(--text-primary)" };
const muted = { color: "var(--text-muted)" };

/* ───────────────────────── Action center ───────────────────────── */

const TONE = {
  warn: { dot: "#d97706", bg: "rgba(217,119,6,.10)" },
  alert: { dot: "#dc2626", bg: "rgba(220,38,38,.10)" },
  good: { dot: "#16a34a", bg: "rgba(22,163,74,.10)" },
  info: { dot: "#2563eb", bg: "rgba(37,99,235,.10)" },
};

export function ActionCenterCard({ actions, carts, loading }) {
  const list = Array.isArray(actions) ? actions : [];
  const open = list.reduce((n, a) => n + (Number(a.count) || 0), 0);
  return (
    <div className={panel}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold" style={title}>
          Today’s to-do
        </h3>
        <span className="text-[11px]" style={muted}>
          {loading ? "…" : open ? `${open} open` : "All clear ✓"}
        </span>
      </div>
      <p className="text-xs" style={muted}>
        What needs doing today. Tap any box to open the list.
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {list.map((a) => {
          const t = TONE[a.tone] || TONE.info;
          const done = !a.count;
          return (
            <li key={a.key}>
              <Link
                href={a.href}
                className="group flex h-full items-center gap-3 rounded-lg border border-border-hairline px-3 py-2.5 transition hover:border-[var(--accent-line)]"
                style={{ background: done ? "transparent" : t.bg }}
              >
                <span
                  className="font-gauge flex h-9 min-w-[36px] items-center justify-center rounded-lg px-2 text-base font-bold tabular-nums"
                  style={{ color: done ? "var(--text-muted)" : t.dot }}
                >
                  {done ? "✓" : a.count}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold" style={title}>
                    {a.label}
                  </span>
                  <span className="block truncate text-[11px]" style={muted}>
                    {done ? "Nothing waiting" : a.hint}
                  </span>
                </span>
                <span className="ml-auto text-xs opacity-0 transition group-hover:opacity-100" style={muted} aria-hidden>
                  →
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {carts?.abandonedOpen ? (
        <p className="mt-3 text-xs" style={muted}>
          Open abandoned carts: <b style={title}>{carts.abandonedOpen}</b> worth{" "}
          <b style={title}>{formatAdminPrice(carts.abandonedValue || 0)}</b>
          {carts.recovered ? ` · ${carts.recovered} recovered this period` : ""}
        </p>
      ) : null}
    </div>
  );
}

/* ───────────────────────── Pakistan map ───────────────────────── */

const W = 520;
const H = 470;

function successColor(rate) {
  if (rate == null) return "#64748b"; // not enough settled parcels yet
  if (rate >= 85) return "#16a34a";
  if (rate >= 70) return "#d97706";
  return "#dc2626";
}

export function PakistanOrdersMap({ map, rangeLabel, loading }) {
  const [hover, setHover] = useState(null);
  const cities = (map?.cities || []).filter((c) => c.lat != null);
  const max = cities.reduce((m, c) => Math.max(m, c.orders), 1);
  const outlines = useMemo(
    () =>
      PK_PROVINCES.map((p) => ({
        id: p.id,
        d:
          p.ring
            .map(([lng, lat], i) => {
              const [x, y] = projectToMap(lat, lng, W, H);
              return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
            })
            .join(" ") + " Z",
      })),
    []
  );
  const top = [...cities].slice(0, 6);
  // Label the biggest cities, skipping any that would collide (e.g. Rawalpindi next to Islamabad).
  const labelled = [];
  for (const c of cities.slice(0, 8)) {
    const [x, y] = projectToMap(c.lat, c.lng, W, H);
    if (labelled.some((l) => Math.abs(l.x - x) < 70 && Math.abs(l.y - y) < 18)) continue;
    labelled.push({ c, x, y });
    if (labelled.length >= 5) break;
  }
  const active = hover || null;

  return (
    <div className={panel}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold" style={title}>
          Orders map — Pakistan
        </h3>
        <span className="text-[11px]" style={muted}>
          {rangeLabel}
        </span>
      </div>
      <p className="text-xs" style={muted}>
        Bubble size = orders · colour = delivery success (green ≥85%, amber 70–85%, red &lt;70%, grey = too few
        settled)
      </p>

      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Orders by city on a map of Pakistan">
            {outlines.map((o) => (
              <path key={o.id} d={o.d} fill="var(--border-hairline)" stroke="var(--text-muted)" strokeOpacity=".45" strokeWidth="1" />
            ))}
            {cities
              .slice()
              .reverse()
              .map((c) => {
                const [x, y] = projectToMap(c.lat, c.lng, W, H);
                const r = 4 + Math.sqrt(c.orders / max) * 22;
                const color = successColor(c.successRate);
                const isActive = active?.city === c.city;
                return (
                  <g
                    key={c.city}
                    onMouseEnter={() => setHover(c)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => setHover(c)}
                    style={{ cursor: "pointer" }}
                  >
                    <circle cx={x} cy={y} r={r} fill={color} fillOpacity={isActive ? 0.55 : 0.28} stroke={color} strokeWidth={isActive ? 2.5 : 1.5} />
                    <circle cx={x} cy={y} r={2} fill={color} />
                  </g>
                );
              })}
            {labelled.map(({ c, x, y }) => {
              return (
                <text key={`l-${c.city}`} x={x + 8} y={y - 6} fontSize="12" fontWeight="700" fill="var(--text-primary)" style={{ pointerEvents: "none" }}>
                  {c.city}
                </text>
              );
            })}
          </svg>
          {loading ? (
            <span className="absolute inset-0 flex items-center justify-center text-xs" style={muted}>
              Loading…
            </span>
          ) : null}
        </div>

        <div className="min-w-0">
          {active ? (
            <div className="mb-3 rounded-lg border border-border-hairline p-3">
              <p className="text-sm font-bold" style={title}>
                {active.city}
              </p>
              <p className="mt-1 text-xs" style={muted}>
                {active.orders} orders · {formatAdminPrice(active.booked)}
              </p>
              <p className="text-xs" style={muted}>
                {active.delivered} delivered · {active.returned} returned
                {active.successRate != null ? ` · ${active.successRate}% success` : ""}
              </p>
            </div>
          ) : (
            <p className="mb-3 text-xs" style={muted}>
              Tap a bubble for details.
            </p>
          )}
          <ul className="space-y-2">
            {top.map((c) => (
              <li key={c.city} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: successColor(c.successRate) }} />
                  <span className="truncate" style={title}>
                    {c.city}
                  </span>
                </span>
                <span className="shrink-0 font-gauge text-xs tabular-nums" style={muted}>
                  {c.orders}
                  {c.successRate != null ? ` · ${c.successRate}%` : ""}
                </span>
              </li>
            ))}
          </ul>
          {map?.unmapped?.length ? (
            <p className="mt-3 text-[11px]" style={muted}>
              Not on map (unknown spelling): {map.unmapped.map((u) => `${u.city} (${u.orders})`).join(", ")}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Funnel ───────────────────────── */

const FUNNEL_COLORS = [
  "linear-gradient(90deg,#0ea5e9,#38bdf8)",
  "linear-gradient(90deg,#0d9488,#2dd4bf)",
  "linear-gradient(90deg,#7c3aed,#a78bfa)",
  "linear-gradient(90deg,#ca8a04,#f6c453)",
  "linear-gradient(90deg,#059669,#34d399)",
];

export function SalesFunnelCard({ funnel, repeat, rangeLabel }) {
  const steps = Array.isArray(funnel) ? funnel : [];
  const top = Math.max(1, steps[0]?.value || 1);
  return (
    <div className={panel}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold" style={title}>
          Sales funnel
        </h3>
        <span className="text-[11px]" style={muted}>
          {rangeLabel}
        </span>
      </div>
      <p className="text-xs" style={muted}>
        Where customers leave before ordering. The biggest gap is the one to fix first.
      </p>
      <ul className="mt-4 space-y-2.5">
        {steps.map((s, i) => {
          const prev = i ? steps[i - 1].value : null;
          const stepRate = prev ? Math.round((s.value / prev) * 1000) / 10 : null;
          const width = Math.max(3, Math.round((s.value / top) * 100));
          return (
            <li key={s.key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span style={title}>{s.label}</span>
                <span className="font-gauge text-xs tabular-nums" style={muted}>
                  {Number(s.value || 0).toLocaleString("en-PK")}
                  {stepRate != null ? ` · ${stepRate}% of previous` : ""}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full" style={{ background: "var(--border-hairline)" }}>
                <div
                  className="dash-grow h-full rounded-full"
                  style={{
                    width: `${width}%`,
                    background: FUNNEL_COLORS[i % FUNNEL_COLORS.length],
                    animationDelay: `${i * 90}ms`,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {repeat?.rate != null ? (
        <p className="mt-4 rounded-lg border border-border-hairline px-3 py-2 text-xs" style={muted}>
          🔁 <b style={title}>{repeat.rate}%</b> of orders came from repeat customers ({repeat.repeatOrders} of{" "}
          {repeat.identifiedOrders}).
        </p>
      ) : null}
      <p className="mt-2 text-[11px]" style={muted}>
        Carts are counted from when cart tracking runs; visitors from website tracking days.
      </p>
    </div>
  );
}

/* ───────────────────────── Heatmap ───────────────────────── */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HEAT_STOPS = [
  [20, 184, 166],
  [52, 211, 153],
  [246, 196, 83],
  [249, 115, 22],
];
/** Teal (few orders) → emerald → gold → orange (busiest). */
function heatCell(t) {
  const x = Math.min(1, Math.max(0, t)) * (HEAT_STOPS.length - 1);
  const i = Math.min(HEAT_STOPS.length - 2, Math.floor(x));
  const f = x - i;
  const c = HEAT_STOPS[i].map((v, k) => Math.round(v + (HEAT_STOPS[i + 1][k] - v) * f));
  return `rgba(${c[0]},${c[1]},${c[2]},${0.35 + 0.65 * t})`;
}

export function OrderHeatmapCard({ heatmap, rangeLabel }) {
  const grid = Array.isArray(heatmap) && heatmap.length === 7 ? heatmap : Array.from({ length: 7 }, () => Array(24).fill(0));
  let max = 0;
  let best = null;
  const hourTotals = Array(24).fill(0);
  const dayTotals = Array(7).fill(0);
  grid.forEach((row, d) =>
    row.forEach((n, h) => {
      hourTotals[h] += n;
      dayTotals[d] += n;
      if (n > max) {
        max = n;
        best = { d, h };
      }
    })
  );
  const bestHour = hourTotals.indexOf(Math.max(...hourTotals));
  const bestDay = dayTotals.indexOf(Math.max(...dayTotals));
  const hourLabel = (h) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  const any = max > 0;

  return (
    <div className={panel}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold" style={title}>
          When customers order
        </h3>
        <span className="text-[11px]" style={muted}>
          {rangeLabel} · Pakistan time
        </span>
      </div>
      <p className="text-xs" style={muted}>
        {any
          ? `Most orders come on ${DAYS[bestDay]}s around ${hourLabel(bestHour)}. Run ads and send WhatsApp messages a little before that.`
          : "No orders in this period."}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] table-fixed border-separate" style={{ borderSpacing: 3 }}>
          <colgroup>
            <col style={{ width: 34 }} />
            {Array.from({ length: 24 }, (_, h) => (
              <col key={h} />
            ))}
          </colgroup>
          <tbody>
            {grid.map((row, d) => (
              <tr key={DAYS[d]}>
                <th className="pr-1 text-left text-[10px] font-semibold" style={muted} scope="row">
                  {DAYS[d]}
                </th>
                {row.map((n, h) => (
                  <td
                    key={h}
                    title={`${DAYS[d]} ${hourLabel(h)}: ${n} order${n === 1 ? "" : "s"}`}
                    className="h-5 rounded-[4px] transition-transform hover:scale-125"
                    style={{
                      background: n ? heatCell(n / (max || 1)) : "var(--border-hairline)",
                      outline: best && best.d === d && best.h === h ? "2px solid var(--text-primary)" : "none",
                      outlineOffset: 1,
                    }}
                  />
                ))}
              </tr>
            ))}
            <tr>
              <th />
              {Array.from({ length: 24 }, (_, h) => (
                <td key={h} className="overflow-visible whitespace-nowrap pt-1 text-left text-[9px]" style={muted}>
                  {h % 3 === 0 ? hourLabel(h) : ""}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {any ? (
        <div className="mt-3 flex items-center justify-end gap-2 text-[10px]" style={muted}>
          fewer
          <span className="h-2 w-28 rounded-full" style={{ background: "linear-gradient(90deg,rgba(20,184,166,.45),#34d399,#f6c453,#f97316)" }} />
          busiest
        </div>
      ) : null}
    </div>
  );
}
