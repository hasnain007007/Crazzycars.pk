/**
 * Orders by location — Shopify Live View style: a 3D map of Pakistan (flat map on
 * request) with orders flowing out of the CrazzyCars shop in Gujranwala, people on the
 * website right now, and a city table. Click a city or province for its full detail.
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DualStatusBadges } from "@/components/orders/DualStatusBadges";
import { cityCoords, cityKey } from "@/lib/pkGeo";
import { PK_PROVINCES, provinceAt } from "@/lib/pkProvinces";
import { useLivePresence } from "./LiveUsersCard";
import { PakistanMap3D } from "./PakistanMap3D";
import { Card, Empty, Skeleton, money, moneyShort, num, pct } from "./ui";

function Segmented({ value, onChange, options, label }) {
  return (
    <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: "var(--d-border-strong)" }} role="tablist" aria-label={label}>
      {options.map(([k, l]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={value === k}
          onClick={() => onChange(k)}
          className="h-7 rounded-md px-2.5 text-[12.5px] font-medium"
          style={value === k ? { background: "var(--d-subdued)", color: "var(--d-text)", boxShadow: "inset 0 0 0 1px var(--d-border)" } : { color: "var(--d-sub)" }}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function shortDate(d) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
}

function DayBars({ days }) {
  const max = Math.max(1, ...days.map((d) => d.orders));
  const w = 100 / Math.max(1, days.length);
  return (
    <div>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="block h-14 w-full" aria-hidden>
        {days.map((d, i) => (
          <rect
            key={d.date}
            x={i * w + w * 0.15}
            y={32 - Math.max(d.orders ? 1.5 : 0.6, (d.orders / max) * 31)}
            width={w * 0.7}
            height={Math.max(d.orders ? 1.5 : 0.6, (d.orders / max) * 31)}
            rx={0.6}
            fill={d.orders ? "var(--d-series)" : "var(--d-border)"}
          >
            <title>{`${shortDate(`${d.date}T12:00:00+05:00`)}: ${d.orders} orders`}</title>
          </rect>
        ))}
      </svg>
      {days.length ? (
        <div className="mt-1 flex justify-between text-[11px]" style={{ color: "var(--d-faint)" }}>
          <span>{shortDate(`${days[0].date}T12:00:00+05:00`)}</span>
          <span>{shortDate(`${days[days.length - 1].date}T12:00:00+05:00`)}</span>
        </div>
      ) : null}
    </div>
  );
}

function Mini({ label, value, sub }) {
  return (
    <div className="rounded-lg px-3 py-2" style={{ background: "var(--d-subdued)" }}>
      <div className="text-[11.5px]" style={{ color: "var(--d-sub)" }}>{label}</div>
      <div className="tnum text-[16px] font-semibold" style={{ color: "var(--d-text)" }}>{value}</div>
      {sub ? <div className="text-[11px]" style={{ color: "var(--d-faint)" }}>{sub}</div> : null}
    </div>
  );
}

function PlaceDetail({ selected, queryString, rangeLabel, canMoney, onBack, onPick }) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  useEffect(() => {
    let cancelled = false;
    const q = new URLSearchParams(queryString);
    q.set(selected.kind === "city" ? "city" : "province", selected.id);
    fetch(`/api/dashboard/place?${q.toString()}`, { credentials: "include" })
      .then((r) => r.json())
      .then((j) => !cancelled && setState({ loading: false, data: j.success ? j.data : null, error: j.success ? "" : j.error || "Could not load." }))
      .catch(() => !cancelled && setState({ loading: false, data: null, error: "Could not load." }));
    return () => {
      cancelled = true;
    };
  }, [selected, queryString]);

  const d = state.data;
  return (
    <div className="p-4 md:p-5">
      <button type="button" onClick={onBack} className="dsh-link inline-flex items-center gap-1">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> All cities
      </button>
      {state.loading && !d ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : !d ? (
        <p className="dsh-sub mt-4">{state.error || "Nothing found."}</p>
      ) : (
        <>
          <h3 className="mt-3 text-[17px] font-semibold" style={{ color: "var(--d-text)" }}>{d.name}</h3>
          <p className="dsh-sub">
            {d.kind === "province" ? "Province" : d.province || "City"} · {rangeLabel}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Mini label="Orders" value={num(d.orders)} sub={`${pct(d.share)} of all orders`} />
            {canMoney ? <Mini label="Sales" value={money(d.sales)} sub={`Avg order ${money(d.avgOrder)}`} /> : null}
            <Mini
              label="Delivered"
              value={d.successRate == null ? "—" : pct(d.successRate)}
              sub={`${num(d.delivered)} delivered · ${num(d.returned)} returned`}
            />
            <Mini label="Still moving" value={num(d.open + d.shipped)} sub={`${num(d.open)} to send · ${num(d.shipped)} with courier`} />
          </div>

          <p className="dsh-label mb-1.5 mt-4">Orders per day</p>
          <DayBars days={d.days} />

          {d.topCities?.length ? (
            <>
              <p className="dsh-label mb-1 mt-4">Top cities</p>
              <ul className="dsh-divide">
                {d.topCities.map((c) => (
                  <li key={c.city}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between py-1.5 text-left text-[13px] hover:underline"
                      style={{ color: "var(--d-text)" }}
                      onClick={() => onPick({ kind: "city", id: cityKey(c.city) })}
                    >
                      {c.city}
                      <span className="tnum" style={{ color: "var(--d-sub)" }}>{num(c.orders)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {d.topProducts?.length ? (
            <>
              <p className="dsh-label mb-1 mt-4">Best sellers here</p>
              <ul className="dsh-divide">
                {d.topProducts.map((p) => (
                  <li key={p.id || p.name} className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
                    <span className="truncate" style={{ color: "var(--d-text)" }} title={p.name}>{p.name}</span>
                    <span className="tnum shrink-0" style={{ color: "var(--d-sub)" }}>
                      {num(p.units)} sold{canMoney && p.revenue != null ? ` · ${moneyShort(p.revenue)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {d.recent?.length ? (
            <>
              <p className="dsh-label mb-1 mt-4">Latest orders</p>
              <ul className="dsh-divide">
                {d.recent.map((o) => (
                  <li key={o.id} className="py-2 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/orders/${o.id}`} className="font-semibold hover:underline" style={{ color: "var(--d-text)" }}>
                        #{o.orderNumber}
                      </Link>
                      <span className="tnum" style={{ color: "var(--d-sub)" }}>
                        {shortDate(o.date)}
                        {canMoney && o.total != null ? ` · ${money(o.total)}` : ""}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate" style={{ color: "var(--d-sub)" }}>
                        {o.customerName}
                        {d.kind === "province" && o.city ? ` · ${o.city}` : ""}
                      </span>
                      <DualStatusBadges orderStatus={o.status} paymentStatus={o.paymentStatus} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

export function GeoCard({ map, loading, financialsHidden, rangeLabel, queryString }) {
  const canMoney = !financialsHidden;
  const [measure, setMeasure] = useState("orders");
  const [mode, setMode] = useState("3d");
  const [hover, setHover] = useState(null);
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const presence = useLivePresence();

  const cities = useMemo(
    () => (Array.isArray(map?.cities) ? map.cities.map((c) => ({ ...c, key: c.key || cityKey(c.city) })) : []),
    [map]
  );
  const value = useCallback((c) => (measure === "sales" ? c.booked || 0 : c.orders || 0), [measure]);

  const { provinceValues, provinceOrders, abroad, totalOrders, totalSales } = useMemo(() => {
    const vals = new Map();
    const ords = new Map();
    let out = 0;
    let tO = 0;
    let tS = 0;
    for (const c of cities) {
      tO += c.orders || 0;
      tS += c.booked || 0;
      if (c.lat == null) continue;
      const id = provinceAt(c.lat, c.lng);
      if (!id) {
        out += c.orders || 0;
        continue;
      }
      vals.set(id, (vals.get(id) || 0) + value(c));
      ords.set(id, (ords.get(id) || 0) + (c.orders || 0));
    }
    return { provinceValues: vals, provinceOrders: ords, abroad: out, totalOrders: tO, totalSales: tS };
  }, [cities, value]);

  const live = useMemo(() => {
    const by = new Map();
    let away = 0;
    for (const v of presence?.visitors || []) {
      const cc = String(v.countryCode || "").toUpperCase();
      if (cc && cc !== "PK") {
        away += 1;
        continue;
      }
      const c = cityCoords(v.city);
      if (!c) continue;
      const k = cityKey(v.city);
      const row = by.get(k) || { city: v.city, lat: c[0], lng: c[1], count: 0 };
      row.count += 1;
      by.set(k, row);
    }
    return { points: [...by.values()], abroad: away, total: presence?.visitors?.length || 0 };
  }, [presence]);

  const total = measure === "sales" ? totalSales : totalOrders;
  const tableRows = [...cities].sort((a, b) => value(b) - value(a));
  const shownRows = showAll ? tableRows : tableRows.slice(0, 8);

  const hoverText = (() => {
    if (!hover) return null;
    if (hover.kind === "city") {
      return (
        <>
          <b style={{ color: "var(--d-text)" }}>{hover.city}</b>
          {" · "}
          {num(hover.orders)} orders
          {canMoney && hover.booked != null ? ` · ${money(hover.booked)}` : ""}
          {hover.successRate != null ? ` · ${hover.successRate}% delivered` : ""}
        </>
      );
    }
    const o = provinceOrders.get(hover.id) || 0;
    return (
      <>
        <b style={{ color: "var(--d-text)" }}>{hover.name}</b>
        {" · "}
        {num(o)} orders
        {totalOrders ? ` · ${pct((o / totalOrders) * 100)} of all orders` : ""}
      </>
    );
  })();

  const ranking = PK_PROVINCES.map((p) => ({ id: p.id, name: p.name, v: provinceValues.get(p.id) || 0 }))
    .filter((p) => p.v > 0)
    .sort((a, b) => b.v - a.v);

  const actions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {canMoney ? (
        <Segmented value={measure} onChange={setMeasure} label="Show" options={[["orders", "Orders"], ["sales", "Sales"]]} />
      ) : null}
      <Segmented value={mode} onChange={setMode} label="View" options={[["3d", "3D"], ["flat", "Map"]]} />
    </div>
  );

  return (
    <Card title="Orders by location" subtitle={`Where orders were delivered · ${rangeLabel}`} action={actions} bodyClassName="px-0 pb-0 pt-3">
      {loading && !cities.length ? (
        <div className="grid gap-4 px-4 pb-5 md:grid-cols-2 md:px-5">
          <Skeleton className="aspect-[4/3] w-full" />
          <div className="space-y-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        </div>
      ) : !cities.length ? (
        <div className="px-5 pb-5">
          <Empty>No orders with a delivery city in this period.</Empty>
        </div>
      ) : (
        <div className="grid border-t lg:grid-cols-[minmax(0,1.5fr)_minmax(340px,1fr)]" style={{ borderColor: "var(--d-border)" }}>
          {/* Map */}
          <div className="relative border-b p-3 md:p-4 lg:border-b-0 lg:border-r" style={{ borderColor: "var(--d-border)" }}>
            <PakistanMap3D
              cities={cities}
              value={value}
              formatValue={(c) => (measure === "sales" ? moneyShort(c.booked || 0) : num(c.orders || 0))}
              renderTip={(c, liveCount) => (
                <>
                  <div className="text-[13px] font-semibold" style={{ color: "var(--d-text)" }}>{c.city}</div>
                  <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-[12px]">
                    <dt style={{ color: "var(--d-sub)" }}>Orders</dt>
                    <dd className="tnum m-0 text-right">{num(c.orders)}</dd>
                    {canMoney && c.booked != null ? (
                      <>
                        <dt style={{ color: "var(--d-sub)" }}>Sales</dt>
                        <dd className="tnum m-0 text-right">{money(c.booked)}</dd>
                      </>
                    ) : null}
                    <dt style={{ color: "var(--d-sub)" }}>Delivered</dt>
                    <dd className="tnum m-0 text-right">{c.successRate == null ? "—" : `${c.successRate}%`}</dd>
                    {liveCount ? (
                      <>
                        <dt style={{ color: "var(--d-sub)" }}>On site now</dt>
                        <dd className="tnum m-0 text-right" style={{ color: "var(--d-ok)" }}>{liveCount}</dd>
                      </>
                    ) : null}
                  </dl>
                  <div className="mt-1.5 text-[11px]" style={{ color: "var(--d-faint)" }}>Click for details</div>
                </>
              )}
              live={live.points}
              mode={mode}
              selected={selected}
              onSelect={(s) => setSelected((cur) => (cur && cur.kind === s.kind && cur.id === s.id ? null : s))}
              onClear={() => setSelected(null)}
              onHover={setHover}
              measureLabel={ranking.map((p) => `${p.name}: ${measure === "sales" ? money(p.v) : num(p.v)}`).join(", ")}
            />

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-[12px]" style={{ color: "var(--d-sub)" }}>
              <span className="flex items-center gap-1.5">
                <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden>
                  <path d="M1 3.5 5 1.5l4 2V12l-4 1.5L1 12Z" fill="var(--m-col-2)" />
                  <path d="M1 3.5 5 1.5l4 2-4 2Z" fill="var(--m-col-top)" />
                </svg>
                {mode === "3d" ? "Taller column" : "Bigger circle"} = more {measure === "sales" ? "sales" : "orders"}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: "var(--d-ok)", background: "color-mix(in srgb, var(--d-ok) 18%, transparent)" }} />
                On the website now
                {live.total ? <b className="tnum" style={{ color: "var(--d-text)" }}>{live.total}</b> : null}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#d71920" }} /> Our shop
              </span>
              <span className="ml-auto hidden text-[11.5px] xl:inline" style={{ color: "var(--d-faint)" }}>
                Click to open{mode === "3d" ? " · drag to turn" : ""}
              </span>
            </div>

            <div className="mt-2 flex min-h-[32px] items-center rounded-lg px-3 py-1.5 text-[12.5px]" style={{ background: "var(--d-subdued)", color: "var(--d-sub)" }} aria-live="polite">
              {hoverText ? <span>{hoverText}</span> : (
                <span>
                  {ranking.length ? "Most orders from " : ""}
                  {ranking
                    .slice(0, 3)
                    .map((p) => `${p.id === "KP" ? "KP" : p.name} ${pct((p.v / (total || 1)) * 100, 0)}`)
                    .join(" · ")}
                </span>
              )}
            </div>
            {abroad || live.abroad || map?.unmapped?.length ? (
              <p className="dsh-sub mt-2 px-1 text-[11.5px]">
                Not on the map:{" "}
                {[
                  abroad ? `${num(abroad)} orders outside Pakistan` : null,
                  live.abroad ? `${num(live.abroad)} ${live.abroad === 1 ? "visitor" : "visitors"} abroad` : null,
                  map?.unmapped?.length
                    ? map.unmapped
                        .slice(0, 3)
                        .map((x) => `${x.city} (${x.orders})`)
                        .join(", ")
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </div>

          {/* Table or detail — scrolls inside the map's height on wide screens */}
          <div className="min-w-0 lg:relative">
            <div className="lg:absolute lg:inset-0 lg:overflow-y-auto">
            {selected ? (
              <PlaceDetail
                selected={selected}
                queryString={queryString}
                rangeLabel={rangeLabel}
                canMoney={canMoney}
                onBack={() => setSelected(null)}
                onPick={setSelected}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="dsh-table dsh-table-tight">
                  <thead>
                    <tr>
                      <th>City</th>
                      <th className="text-right">Orders</th>
                      {canMoney ? <th className="text-right">Sales</th> : null}
                      <th className="text-right" title="Delivered ÷ (delivered + returned)">Delivered</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownRows.map((c) => {
                      const share = total ? (value(c) / total) * 100 : 0;
                      return (
                        <tr
                          key={c.key || c.city}
                          className="cursor-pointer"
                          onMouseEnter={() => c.lat != null && setHover({ kind: "city", ...c })}
                          onClick={() => setSelected({ kind: "city", id: c.key })}
                        >
                          <td className="whitespace-nowrap font-medium" style={{ color: "var(--d-text)" }}>
                            {c.city}
                          </td>
                          <td className="tnum text-right whitespace-nowrap">
                            <span style={{ color: "var(--d-text)" }}>{num(c.orders)}</span>
                            <span className="ml-1.5 inline-block w-9 text-[11.5px]" style={{ color: "var(--d-faint)" }}>
                              {pct(share, 0)}
                            </span>
                          </td>
                          {canMoney ? <td className="tnum whitespace-nowrap text-right">{moneyShort(c.booked)}</td> : null}
                          <td className="tnum text-right">
                            {c.successRate == null ? (
                              <span style={{ color: "var(--d-faint)" }}>—</span>
                            ) : (
                              <span style={{ color: c.successRate < 70 ? "var(--d-crit)" : "var(--d-text)" }}>{c.successRate}%</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {tableRows.length > 8 ? (
                  <div className="border-t px-3 py-2.5" style={{ borderColor: "var(--d-border)" }}>
                    <button type="button" className="dsh-link" onClick={() => setShowAll((v) => !v)}>
                      {showAll ? "Show top 8" : `Show all ${tableRows.length} cities`}
                    </button>
                  </div>
                ) : null}
              </div>
            )}
            </div>
          </div>
        </div>
      )}
      {cities.length ? (
        <p className="border-t px-4 py-2 text-[11px] md:px-5" style={{ borderColor: "var(--d-border)", color: "var(--d-faint)" }}>
          Lines show parcels leaving our shop in Gujranwala. Delivered % appears once a city has 2 finished parcels.
          Borders: geoBoundaries (CC BY 4.0).
        </p>
      ) : null}
    </Card>
  );
}
