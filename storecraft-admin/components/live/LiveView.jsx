/**
 * Admin › Live view. Like Shopify's live view: the map fills the page, with today's
 * numbers and who is on the website right now laid over it.
 * Visitors refresh every 15 s (shared presence poll); today's numbers every 30 s.
 */
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Monitor, Smartphone } from "lucide-react";
import { useLivePresence } from "@/components/dashboard/LiveUsersCard";
import { money, num, pct, Skeleton } from "@/components/dashboard/ui";
import { cityCoords, cityKey } from "@/lib/pkGeo";
import { LiveMap } from "./LiveMap";

const LIVE_POLL_MS = 30_000;

function useLiveStats() {
  const [state, setState] = useState({ data: null, error: "" });
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/live", {
          credentials: "include",
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Could not load today's numbers");
        if (alive) setState({ data: json.data, error: "" });
      } catch (e) {
        if (alive) setState((s) => ({ ...s, error: String(e.message || e) }));
      }
    };
    load();
    const t = setInterval(load, LIVE_POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return state;
}

const isForeign = (v) => v.countryCode && v.countryCode.toUpperCase() !== "PK";

/** Group live visitors into Pakistani cities (on the map), other countries, and unknown. */
export function groupVisitors(visitors = []) {
  const cities = new Map();
  const countries = new Map();
  let unknown = 0;
  for (const v of visitors) {
    if (isForeign(v)) {
      const name = v.country || v.countryCode;
      const row = countries.get(name) || {
        country: name,
        code: v.countryCode.toUpperCase(),
        count: 0,
        cities: new Set(),
      };
      row.count += 1;
      if (v.city) row.cities.add(v.city);
      countries.set(name, row);
      continue;
    }
    const name = v.city || v.region;
    if (!name) {
      unknown += 1;
      continue;
    }
    // Cities we can't place still get listed by name; they just have no dot on the map.
    const coords = cityCoords(v.city) || cityCoords(v.region) || null;
    const key = cityKey(name);
    const row = cities.get(key) || {
      key,
      city: name,
      region: v.region && v.region !== v.city ? v.region : "",
      coords,
      count: 0,
    };
    row.count += 1;
    cities.set(key, row);
  }
  const byCount = (a, b) => b.count - a.count;
  return {
    cities: [...cities.values()].sort(byCount),
    countries: [...countries.values()].map((c) => ({ ...c, cities: [...c.cities].slice(0, 3) })).sort(byCount),
    unknown,
  };
}

const since = (sec) => {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
};
const timeAgo = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return `${h} hr ago`;
};

function Panel({ title, note, children, className = "" }) {
  return (
    <section className={`lv-panel ${className}`}>
      {title ? (
        <header className="lv-panel-head">
          <h2>{title}</h2>
          {note ? <span>{note}</span> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

function Stat({ label, value, sub, loading }) {
  return (
    <div className="lv-stat">
      <div className="lv-stat-label">{label}</div>
      {loading ? <Skeleton className="mt-1.5 h-5 w-20" /> : <div className="lv-stat-value tnum">{value}</div>}
      {sub ? <div className="lv-stat-sub">{sub}</div> : null}
    </div>
  );
}

export function LiveView() {
  const live = useLivePresence();
  const { data, error } = useLiveStats();
  const loading = !data && !error;
  const visitors = useMemo(() => live?.visitors || [], [live]);
  const groups = useMemo(() => groupVisitors(visitors), [visitors]);
  const liveCount = live?.liveUsers;
  const onCheckout = live?.onCheckout || 0;
  const b = data?.behaviour;
  const hidden = data?.financialsHidden;

  const updated = live?.updatedAt
    ? new Date(live.updatedAt)
        .toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          timeZone: "Asia/Karachi",
        })
        .toLowerCase()
    : null;

  return (
    <div className="dsh lv -mx-4 -my-5 md:-mx-6 md:-my-6">
      <div className="lv-top">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard" className="dsh-btn lv-back" aria-label="Back to dashboard">
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </Link>
          <div className="min-w-0">
            <h1 className="lv-title">Live view</h1>
            <p className="dsh-sub">
              {updated ? `Updated ${updated} · refreshes on its own` : "Loading…"}
              {live?.error ? " · Couldn't refresh visitors, trying again" : ""}
            </p>
          </div>
        </div>
        <div className="lv-legend" aria-label="Map key">
          <span>
            <i className="lv-key lv-key-live" /> On the website now
          </span>
          <span>
            <i className="lv-key lv-key-order" /> Orders today
          </span>
          <span>
            <i className="lv-key lv-key-shop" /> Shop
          </span>
        </div>
      </div>

      <div className="lv-map">
        <LiveMap visitorCities={groups.cities} orderCities={data?.orderCities || []} />
      </div>

      <aside className="lv-col lv-col-left">
        <Panel>
          <div className="lv-now">
            <span className="dsh-live-dot" aria-hidden />
            <span className="lv-now-label">Visitors right now</span>
          </div>
          <div className="lv-now-value tnum">{liveCount == null ? "…" : num(liveCount)}</div>
          <p className="lv-stat-sub">
            {onCheckout ? `${num(onCheckout)} on the checkout page · ` : ""}
            active in the last 90 seconds
          </p>
        </Panel>

        <Panel title="Today" note="since 12 am">
          <div className="lv-stats">
            {!hidden ? <Stat label="Total sales" value={money(data?.sales)} loading={loading} /> : null}
            <Stat label="Sessions" value={num(data?.sessions)} sub="people who visited" loading={loading} />
            <Stat label="Orders" value={num(data?.orders)} loading={loading} />
            <Stat
              label="Conversion rate"
              value={data?.conversionRate == null ? "—" : pct(data.conversionRate)}
              sub="sessions that ordered"
              loading={loading}
            />
            {!hidden ? <Stat label="Average order" value={data?.avgOrder ? money(data.avgOrder) : "—"} loading={loading} /> : null}
          </div>
        </Panel>

        <Panel title="Customer behaviour" note={`last ${b?.windowMinutes || 10} minutes`}>
          <ol className="lv-funnel">
            <li>
              <span className="lv-stat-label">Active carts</span>
              <strong className="tnum">{b ? num(b.activeCarts) : "…"}</strong>
            </li>
            <li>
              <span className="lv-stat-label">Checking out</span>
              <strong className="tnum">{b ? num(Math.max(b.checkingOut, onCheckout)) : "…"}</strong>
            </li>
            <li>
              <span className="lv-stat-label">Purchased</span>
              <strong className="tnum">{b ? num(b.purchased) : "…"}</strong>
            </li>
          </ol>
        </Panel>

        {data?.topProducts?.length ? (
          <Panel title="Selling today">
            <ul className="lv-list">
              {data.topProducts.map((p) => (
                <li key={p.name}>
                  <span className="lv-trunc">{p.name}</span>
                  <span className="tnum lv-count">{num(p.units)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </aside>

      <aside className="lv-col lv-col-right">
        <Panel title="Where visitors are" note={liveCount ? `${num(liveCount)} now` : null}>
          {!visitors.length ? (
            <p className="lv-empty">{live ? "No one is on the website right now." : "Loading…"}</p>
          ) : (
            <ul className="lv-list">
              {groups.cities.map((c) => (
                <li key={c.key}>
                  <span className="min-w-0">
                    <span className="lv-place">{c.city}</span>
                    <span className="lv-place-sub">{[c.region, "Pakistan"].filter(Boolean).join(", ")}</span>
                  </span>
                  <span className="tnum lv-count">{num(c.count)}</span>
                </li>
              ))}
              {groups.countries.map((c) => (
                <li key={c.country}>
                  <span className="min-w-0">
                    <span className="lv-place">
                      <span className="lv-cc">{c.code}</span>
                      {c.country}
                    </span>
                    <span className="lv-place-sub">{c.cities.length ? c.cities.join(", ") : "City not known"}</span>
                  </span>
                  <span className="tnum lv-count">{num(c.count)}</span>
                </li>
              ))}
              {groups.unknown ? (
                <li>
                  <span className="lv-place lv-place-muted">Location not known</span>
                  <span className="tnum lv-count">{num(groups.unknown)}</span>
                </li>
              ) : null}
            </ul>
          )}
        </Panel>

        {visitors.length ? (
          <Panel title="Who's on the site">
            <ul className="lv-people">
              {visitors.slice(0, 8).map((v) => {
                const Device = /mobile|phone|android|ios/i.test(v.device) ? Smartphone : Monitor;
                return (
                  <li key={v.id}>
                    <Device className="lv-person-icon" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <a href={v.nowUrl} target="_blank" rel="noreferrer" className="lv-person-page lv-trunc" title={v.nowLabel}>
                        {v.nowLabel}
                      </a>
                      <span className="lv-place-sub lv-trunc">
                        {[v.place || "Location not known", v.source || null, `${since(v.onSiteSec)} on site`].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {v.nowKind === "checkout" ? <span className="lv-tag">Checkout</span> : null}
                  </li>
                );
              })}
            </ul>
            {visitors.length > 8 ? <p className="lv-more">+{num(visitors.length - 8)} more on the dashboard list</p> : null}
          </Panel>
        ) : null}

        {data?.recentOrders?.length ? (
          <Panel title="Orders today">
            <ul className="lv-list">
              {data.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`} className="min-w-0 lv-row-link">
                    <span className="lv-place">#{o.number}</span>
                    <span className="lv-place-sub lv-trunc">
                      {[o.city || null, `${o.items} ${o.items === 1 ? "item" : "items"}`, timeAgo(o.createdAt)].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                  {o.total != null ? <span className="tnum lv-count">{money(o.total)}</span> : null}
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}

        {error ? <p className="lv-empty">Couldn&apos;t load today&apos;s numbers: {error}</p> : null}
      </aside>
    </div>
  );
}
