/**
 * Dashboard › Pakistan Live Map — the 3D command card.
 * Orders / sales per city come from /api/dashboard/smart (map.cities); live visitors from the
 * shared /api/presence poll. Falls back to the flat SVG map when WebGL is not available.
 */
"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { Activity, Crosshair, Minus, Pause, Play, Plus, Radio, Truck, Wallet } from "lucide-react";
import { formatAdminPrice } from "@/lib/currency";
import { cityCoords } from "@/lib/pkGeo";
import { PK_PROVINCES, provinceAt } from "@/lib/pkProvinces";
import { useLivePresence } from "./LiveUsersCard";
import { PakistanOrdersMap } from "./SmartCards";

const Pakistan3DMap = dynamic(() => import("./Pakistan3DMap"), {
  ssr: false,
  loading: () => <MapLoading />,
});

const SUCCESS = { good: "#34d399", warn: "#fbbf24", bad: "#f87171", none: "#a5b4fc" };
function tone(rate) {
  if (rate == null) return "none";
  if (rate >= 85) return "good";
  if (rate >= 70) return "warn";
  return "bad";
}
const HEAT_CSS = "linear-gradient(90deg,#0f6e5e,#18a884,#5ee6b8,#f6c453)";
const PROV_NAME = Object.fromEntries(PK_PROVINCES.map((p) => [p.id, p.name]));

function MapLoading() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-xs text-teal-100/70">
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-teal-300/20 border-t-teal-300" />
        Loading map…
      </div>
    </div>
  );
}

function compact(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1)}k`;
  return String(Math.round(v));
}

const MODES = [
  { id: "orders", label: "Orders", icon: Truck },
  { id: "sales", label: "Sales", icon: Wallet },
  { id: "live", label: "On website now", icon: Radio },
];

function Chip({ icon: Icon, label, value, accent }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 backdrop-blur">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${accent}22`, color: accent }}>
        <Icon size={15} strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">{label}</span>
        <span className="font-gauge block truncate text-[15px] font-semibold tabular-nums text-white">{value}</span>
      </span>
    </div>
  );
}

export function LiveMapSection({ map, rangeLabel, loading }) {
  const presence = useLivePresence();
  const [mode, setMode] = useState("orders");
  const [hover, setHover] = useState(null);
  const [selected, setSelected] = useState(null);
  const [spin, setSpin] = useState(true);
  const [webgl, setWebgl] = useState(true);
  const mapRef = useRef(null);

  const cities = useMemo(
    () =>
      (map?.cities || [])
        .filter((c) => c.lat != null && c.lng != null)
        .map((c) => ({ ...c, prov: provinceAt(c.lat, c.lng) })),
    [map]
  );

  const visitors = presence?.visitors;
  const live = useMemo(() => {
    const by = new Map();
    let abroad = 0;
    let unknown = 0;
    for (const v of visitors || []) {
      const cc = String(v.countryCode || "").toUpperCase();
      if (cc && cc !== "PK") {
        abroad += 1;
        continue;
      }
      const ll = cityCoords(v.city);
      if (!ll) {
        unknown += 1;
        continue;
      }
      const key = v.city.trim();
      const row = by.get(key.toLowerCase()) || { city: key, lat: ll[0], lng: ll[1], count: 0, prov: provinceAt(ll[0], ll[1]), checkout: 0, pages: {} };
      row.count += 1;
      if (v.nowKind === "checkout") row.checkout += 1;
      row.pages[v.nowLabel] = (row.pages[v.nowLabel] || 0) + 1;
      by.set(key.toLowerCase(), row);
    }
    return { points: [...by.values()].sort((a, b) => b.count - a.count), abroad, unknown, total: (visitors || []).length };
  }, [visitors]);
  // Stable identity for the 3D layer: only change when the beacon set really changes.
  const liveKey = live.points.map((p) => `${p.city}:${p.count}`).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const livePoints = useMemo(() => live.points, [liveKey]);

  const provinceStats = useMemo(() => {
    const rows = Object.fromEntries(PK_PROVINCES.map((p) => [p.id, { id: p.id, name: p.name, orders: 0, sales: 0, live: 0, cities: 0 }]));
    for (const c of cities) {
      if (!c.prov || !rows[c.prov]) continue;
      rows[c.prov].orders += c.orders || 0;
      rows[c.prov].sales += c.booked || 0;
      rows[c.prov].cities += 1;
    }
    for (const l of livePoints) if (l.prov && rows[l.prov]) rows[l.prov].live += l.count;
    return rows;
  }, [cities, livePoints]);

  const metricKey = mode === "sales" ? "sales" : mode === "live" ? "live" : "orders";
  const provinceValues = useMemo(
    () => Object.fromEntries(Object.values(provinceStats).map((r) => [r.id, r[metricKey]])),
    [provinceStats, metricKey]
  );
  const provRank = useMemo(
    () => Object.values(provinceStats).filter((r) => r[metricKey] > 0).sort((a, b) => b[metricKey] - a[metricKey]),
    [provinceStats, metricKey]
  );
  const provTotal = provRank.reduce((s, r) => s + r[metricKey], 0) || 1;

  const totals = useMemo(() => {
    const orders = cities.reduce((s, c) => s + (c.orders || 0), 0);
    const sales = cities.reduce((s, c) => s + (c.booked || 0), 0);
    const delivered = cities.reduce((s, c) => s + (c.delivered || 0), 0);
    const returned = cities.reduce((s, c) => s + (c.returned || 0), 0);
    const settled = delivered + returned;
    return { orders, sales, cities: cities.filter((c) => c.orders > 0).length, success: settled ? Math.round((delivered / settled) * 100) : null };
  }, [cities]);

  const labels = useMemo(() => {
    if (mode === "live") {
      return livePoints.slice(0, 6).map((l) => ({ key: `l-${l.city}`, lat: l.lat, lng: l.lng, text: l.city, sub: `${l.count} online`, tone: "#38bdf8", y: 0.9 }));
    }
    const metric = mode === "sales" ? "booked" : "orders";
    const max = Math.max(1, ...cities.map((c) => c[metric] || 0));
    const out = [];
    for (const c of [...cities].sort((a, b) => (b[metric] || 0) - (a[metric] || 0))) {
      // Biggest first; the 3D view hides any label that would overlap a bigger one on screen.
      if (out.length >= 9) break;
      const h = 0.15 + Math.sqrt((c[metric] || 0) / max) * 1.9;
      out.push({
        key: c.city,
        lat: c.lat,
        lng: c.lng,
        text: c.city,
        sub: mode === "sales" ? compact(c.booked) : `${c.orders}`,
        tone: SUCCESS[tone(c.successRate)],
        y: h + 0.35,
      });
    }
    return out;
  }, [cities, livePoints, mode]);

  const detail = useMemo(() => {
    const sel = hover || selected;
    if (!sel) return null;
    if (sel.kind === "city") {
      const c = cities.find((x) => x.city === sel.key);
      return c ? { kind: "city", c } : null;
    }
    if (sel.kind === "live") {
      const l = livePoints.find((x) => x.city === sel.key);
      return l ? { kind: "live", l } : null;
    }
    if (sel.kind === "province") return { kind: "province", p: provinceStats[sel.key] };
    return null;
  }, [hover, selected, cities, livePoints, provinceStats]);

  const topCities = useMemo(() => {
    const metric = mode === "sales" ? "booked" : "orders";
    return [...cities].sort((a, b) => (b[metric] || 0) - (a[metric] || 0)).slice(0, 6);
  }, [cities, mode]);

  if (!webgl) return <PakistanOrdersMap map={map} rangeLabel={rangeLabel} loading={loading} />;

  return (
    <section
      className="dash-map relative overflow-hidden rounded-[22px] border border-white/10 text-white shadow-[0_30px_80px_-30px_rgba(4,30,28,.65)]"
      aria-label="Pakistan live map"
    >
      <div className="pointer-events-none absolute inset-0 dash-map-bg" aria-hidden />

      {/* header */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-teal-300/30 bg-teal-300/10 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.18em] text-teal-200">3D</span>
            <h2 className="text-[17px] font-semibold tracking-tight">Where our orders go</h2>
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
              </span>
              LIVE
            </span>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Every order ({rangeLabel}), sent from our Sialkot shop. Blue lights are people on the website right
            now.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/25 p-1 backdrop-blur" role="tablist" aria-label="Map shows">
          {MODES.map((m) => {
            const Icon = m.icon;
            const on = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setMode(m.id);
                  setSelected(null);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  on ? "bg-gradient-to-b from-teal-300 to-emerald-400 text-[#05201b] shadow-[0_6px_20px_-6px_rgba(52,211,153,.7)]" : "text-white/65 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon size={13} strokeWidth={2.4} />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* stat chips */}
      <div className="relative z-10 mt-4 grid grid-cols-2 gap-2 px-5 md:grid-cols-4">
        <Chip icon={Truck} label="Orders on map" value={totals.orders.toLocaleString("en-PK")} accent="#5eead4" />
        <Chip icon={Wallet} label="Order value" value={formatAdminPrice(totals.sales)} accent="#f6c453" />
        <Chip icon={Crosshair} label={totals.success != null ? "Cities · delivered" : "Cities"} value={`${totals.cities}${totals.success != null ? ` · ${totals.success}%` : ""}`} accent="#34d399" />
        <Chip icon={Activity} label="On website now" value={presence == null ? "…" : `${live.total} ${live.total === 1 ? "person" : "people"}${live.abroad ? ` · ${live.abroad} abroad` : ""}`} accent="#38bdf8" />
      </div>

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* the 3D stage */}
        <div className="relative h-[460px] sm:h-[520px] lg:h-auto lg:min-h-[600px]">
          <Pakistan3DMap
            ref={mapRef}
            cities={cities}
            provinceValues={provinceValues}
            live={livePoints}
            mode={mode}
            labels={labels}
            onHover={setHover}
            onSelect={setSelected}
            onFail={() => setWebgl(false)}
          />
          {loading ? (
            <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-black/40 px-3 py-1 text-[11px] text-white/70 backdrop-blur">
              Updating…
            </span>
          ) : null}

          {/* hover card */}
          {hover && detail ? (
            <div
              className="pointer-events-none absolute z-20 w-56 rounded-xl border border-white/15 bg-[#071a21]/90 p-3 text-xs shadow-2xl backdrop-blur-md"
              style={{ left: hover.x + 14, top: hover.y + 14, transform: hover.x > (hover.w || 0) - 250 ? "translateX(calc(-100% - 28px))" : undefined }}
            >
              <DetailBody detail={detail} />
            </div>
          ) : null}

          {/* map controls */}
          <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-1.5">
            {[
              { label: "Zoom in", icon: Plus, on: () => mapRef.current?.zoom(0.85) },
              { label: "Zoom out", icon: Minus, on: () => mapRef.current?.zoom(1.18) },
              { label: "Reset view", icon: Crosshair, on: () => mapRef.current?.reset() },
              {
                label: spin ? "Stop turning" : "Turn slowly",
                icon: spin ? Pause : Play,
                on: () => {
                  mapRef.current?.setAutoSpin(!spin);
                  setSpin(!spin);
                },
              },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <button
                  key={b.label}
                  type="button"
                  onClick={b.on}
                  title={b.label}
                  aria-label={b.label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-black/35 text-white/75 backdrop-blur transition hover:border-teal-300/40 hover:text-white"
                >
                  <Icon size={14} />
                </button>
              );
            })}
          </div>

          {/* legend */}
          <div className="absolute bottom-4 left-4 z-10 max-w-[calc(100%-5rem)] rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 text-[10.5px] text-white/70 backdrop-blur">
            <div className="flex items-center gap-2">
              <span>Fewer</span>
              <span className="h-1.5 w-24 rounded-full" style={{ background: HEAT_CSS }} />
              <span>more {mode === "live" ? "people online" : mode === "sales" ? "sales" : "orders"} per province</span>
            </div>
            {mode !== "live" ? (
              <div className="mt-1.5 hidden flex-wrap items-center gap-x-3 gap-y-1 sm:flex">
                <span className="text-white/50">Each pillar is a city. Delivered:</span>
                {[
                  ["good", "≥85%"],
                  ["warn", "70–85%"],
                  ["bad", "<70%"],
                  ["none", "too early to tell"],
                ].map(([k, t]) => (
                  <span key={k} className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full" style={{ background: SUCCESS[k], boxShadow: `0 0 8px ${SUCCESS[k]}` }} />
                    {t}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="mt-1.5 flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" /> someone on the website
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_8px_#f6c453]" /> our shop, Sialkot
              </span>
              <span className="hidden text-white/40 sm:inline">Drag to turn the map</span>
            </div>
          </div>
        </div>

        {/* side panel */}
        <aside className="relative border-t border-white/10 bg-black/15 p-5 backdrop-blur-sm lg:border-l lg:border-t-0">
          {selected && detail && !hover ? (
            <div className="mb-5 rounded-xl border border-teal-300/25 bg-teal-300/[0.06] p-3 text-xs">
              <div className="mb-1 flex justify-end">
                <button type="button" className="text-[11px] text-white/50 hover:text-white" onClick={() => setSelected(null)}>
                  Close ✕
                </button>
              </div>
              <DetailBody detail={detail} />
            </div>
          ) : null}

          <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">
            {mode === "live" ? "Online now, by province" : mode === "sales" ? "Sales by province" : "Orders by province"}
          </h3>
          {!provRank.length ? (
            <p className="mt-3 text-xs text-white/50">{mode === "live" ? "Nobody from a known Pakistani city is on the website right now." : "No orders in this period yet."}</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {provRank.map((r, i) => {
                const v = r[metricKey];
                const pct = Math.round((v / provTotal) * 100);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => setSelected({ kind: "province", key: r.id })}
                    >
                      <div className="flex items-baseline justify-between gap-2 text-[13px]">
                        <span className="truncate">
                          <span className="font-gauge mr-1.5 text-[11px] text-white/35">{i + 1}</span>
                          {r.name}
                        </span>
                        <span className="font-gauge shrink-0 text-[11px] tabular-nums text-white/60">
                          {mode === "sales" ? compact(v) : v} · {pct}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                        <div className="dash-grow h-full rounded-full" style={{ width: `${Math.max(3, pct)}%`, background: HEAT_CSS }} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <h3 className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">
            {mode === "live" ? "Online now, by city" : "Top cities"}
          </h3>
          <ul className="mt-2 divide-y divide-white/[0.06]">
            {(mode === "live" ? livePoints.slice(0, 6) : topCities).map((c) => (
              <li key={c.city}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 py-2 text-left text-[13px] hover:text-teal-200"
                  onClick={() => setSelected({ kind: mode === "live" ? "live" : "city", key: c.city })}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        background: mode === "live" ? "#38bdf8" : SUCCESS[tone(c.successRate)],
                        boxShadow: `0 0 8px ${mode === "live" ? "#38bdf8" : SUCCESS[tone(c.successRate)]}`,
                      }}
                    />
                    <span className="truncate">{c.city}</span>
                  </span>
                  <span className="font-gauge shrink-0 text-[11px] tabular-nums text-white/60">
                    {mode === "live" ? `${c.count} online` : mode === "sales" ? formatAdminPrice(c.booked) : `${c.orders} orders`}
                  </span>
                </button>
              </li>
            ))}
            {mode === "live" && !livePoints.length ? <li className="py-2 text-xs text-white/50">Nobody to show right now.</li> : null}
          </ul>
          {mode === "live" && (live.abroad || live.unknown) ? (
            <p className="mt-2 text-[11px] text-white/45">
              Not shown: {live.abroad ? `${live.abroad} outside Pakistan` : ""}
              {live.abroad && live.unknown ? " · " : ""}
              {live.unknown ? `${live.unknown} unknown city` : ""}
            </p>
          ) : null}
          {mode !== "live" && map?.unmapped?.length ? (
            <p className="mt-3 text-[11px] leading-relaxed text-white/40">
              Couldn’t place these cities (check the spelling on the order): {map.unmapped.slice(0, 5).map((u) => `${u.city} (${u.orders})`).join(", ")}
            </p>
          ) : null}
          <p className="mt-4 text-[10px] text-white/30">Borders: geoBoundaries (CC BY 4.0)</p>
        </aside>
      </div>
    </section>
  );
}

function DetailBody({ detail }) {
  if (detail.kind === "city") {
    const c = detail.c;
    return (
      <>
        <p className="flex items-center gap-2 text-sm font-semibold text-white">
          <span className="h-2 w-2 rounded-full" style={{ background: SUCCESS[tone(c.successRate)] }} />
          {c.city}
          {c.prov ? <span className="text-[11px] font-normal text-white/45">{PROV_NAME[c.prov]}</span> : null}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-white/70">
          <span>Orders</span>
          <b className="font-gauge text-right text-white">{c.orders}</b>
          <span>Sales</span>
          <b className="font-gauge text-right text-white">{formatAdminPrice(c.booked)}</b>
          <span>Delivered</span>
          <b className="font-gauge text-right text-emerald-300">{c.delivered}</b>
          <span>Returned</span>
          <b className="font-gauge text-right text-rose-300">{c.returned}</b>
          <span>Delivered rate</span>
          <b className="font-gauge text-right text-white">{c.successRate != null ? `${c.successRate}%` : "—"}</b>
        </div>
      </>
    );
  }
  if (detail.kind === "live") {
    const l = detail.l;
    const pages = Object.entries(l.pages).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return (
      <>
        <p className="flex items-center gap-2 text-sm font-semibold text-white">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          {l.city}
          <span className="text-[11px] font-normal text-sky-200">{l.count} on the website now</span>
        </p>
        {l.checkout ? <p className="mt-1 text-amber-200">{l.checkout} at checkout right now</p> : null}
        <ul className="mt-2 space-y-0.5 text-white/65">
          {pages.map(([p, n]) => (
            <li key={p} className="truncate">
              {n}× {p}
            </li>
          ))}
        </ul>
      </>
    );
  }
  const p = detail.p;
  if (!p) return null;
  return (
    <>
      <p className="text-sm font-semibold text-white">{p.name}</p>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-white/70">
        <span>Orders</span>
        <b className="font-gauge text-right text-white">{p.orders}</b>
        <span>Sales</span>
        <b className="font-gauge text-right text-white">{formatAdminPrice(p.sales)}</b>
        <span>Cities</span>
        <b className="font-gauge text-right text-white">{p.cities}</b>
        <span>Online now</span>
        <b className="font-gauge text-right text-sky-300">{p.live}</b>
      </div>
    </>
  );
}
