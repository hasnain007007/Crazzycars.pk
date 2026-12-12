/**
 * Flat Pakistan map for Live view: the land drawn as a quiet dot grid on white,
 * green pulsing dots where people are on the website right now, blue dots for
 * today's orders (bigger = more orders) and the CrazzyCars shop in Gujranwala.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PK_PROVINCES } from "@/lib/pkProvinces";

const W = 1000;
const PAD = 16;
const KX = Math.cos((30 * Math.PI) / 180);
const BOX = (() => {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of PK_PROVINCES) {
    for (const [lng, lat] of p.ring) {
      minX = Math.min(minX, lng * KX);
      maxX = Math.max(maxX, lng * KX);
      minY = Math.min(minY, -lat);
      maxY = Math.max(maxY, -lat);
    }
  }
  return { minX, maxX, minY, maxY };
})();
const S = (W - PAD * 2) / (BOX.maxX - BOX.minX);
const H = Math.round((BOX.maxY - BOX.minY) * S + PAD * 2);
const project = (lat, lng) => [PAD + (lng * KX - BOX.minX) * S, PAD + (-lat - BOX.minY) * S];
const fmt = (n) => n.toFixed(1);
const RINGS = PK_PROVINCES.map((p) => ({
  id: p.id,
  d: `M${p.ring.map(([lng, lat]) => project(lat, lng).map(fmt).join(",")).join("L")}Z`,
}));

const SHOP = { lat: 32.0729838, lng: 74.1939213 };
const [sx, sy] = project(SHOP.lat, SHOP.lng);
/** Shop badge sits up-right of Gujranwala; when that would run off the map (phones), straight up. */
const badgeFor = (k) => (sx + 110 * k <= W ? { x: 10, y: -50, px: 14, py: -22 } : { x: -48, y: -80, px: 0, py: -52 });

const LABELS = [
  { text: "PUNJAB", lat: 30.6, lng: 71.6 },
  { text: "SINDH", lat: 26.4, lng: 68.4 },
  { text: "BALOCHISTAN", lat: 28.2, lng: 65.3 },
  { text: "KHYBER PAKHTUNKHWA", lat: 34.75, lng: 71.2 },
  { text: "GILGIT-BALTISTAN", lat: 36.15, lng: 75.0 },
];

/**
 * @param {{ visitorCities: {key:string, city:string, coords:[number,number], count:number}[],
 *           orderCities: {city:string, coords:[number,number]|null, orders:number}[] }} props
 */
export function LiveMap({ visitorCities, orderCities }) {
  const [hover, setHover] = useState(null);
  // Map units per screen pixel, so dots and names stay the same readable size at any width.
  const boxRef = useRef(null);
  const [k, setK] = useState(1.5);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      if (w > 0) setK(W / w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const orders = useMemo(() => {
    const max = Math.max(1, ...orderCities.map((c) => c.orders));
    return orderCities
      .filter((c) => c.coords)
      .map((c) => {
        const [x, y] = project(c.coords[0], c.coords[1]);
        return { ...c, x, y, r: 4.5 + Math.sqrt(c.orders / max) * 8 };
      });
  }, [orderCities]);

  const visitors = useMemo(
    () =>
      visitorCities
        .filter((c) => c.coords)
        .map((c) => {
          const [x, y] = project(c.coords[0], c.coords[1]);
          return { ...c, x, y };
        }),
    [visitorCities],
  );
  const badge = badgeFor(k);
  // Busiest cities get a name chip, placed right / left / above / below wherever it doesn't
  // cover another chip, another city's dot or the shop badge. The rest show on hover and in the list.
  const chips = useMemo(() => {
    const badge = badgeFor(k);
    const near = (a, b) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;
    const dot = (x, y, r) => [x - r * k, y - r * k, x + r * k, y + r * k];
    const shopBox = [sx + badge.x * k, sy + badge.y * k, sx + (badge.x + 96) * k, sy + (badge.y + 28) * k];
    const placed = [];
    const out = new Map();
    for (const v of visitors.slice(0, 8)) {
      const own = orders.find((o) => near(o, v));
      const gap = Math.max(10, (own?.r || 0) + 4);
      const blocked = [
        shopBox,
        [sx + Math.min(0, badge.px) * k - 2 * k, sy + badge.py * k, sx + Math.max(0, badge.px) * k + 2 * k, sy],
        ...placed,
        ...visitors.filter((o) => o !== v).map((o) => dot(o.x, o.y, 6)),
        ...orders.filter((o) => !near(o, v)).map((o) => dot(o.x, o.y, o.r)),
      ];
      const w = v.city.length * 7 + 28;
      const h = 20;
      const spots = [
        [gap, -10],
        [-gap - w, -10],
        [-w / 2, -h - gap],
        [-w / 2, gap],
      ];
      for (const [dx, dy] of spots) {
        const box = [v.x + dx * k, v.y + dy * k, v.x + (dx + w) * k, v.y + (dy + h) * k];
        if (box[0] < 0 || box[2] > W || box[1] < 0 || box[3] > H) continue;
        const g = 3 * k;
        if (blocked.some((t) => box[0] < t[2] + g && box[2] > t[0] - g && box[1] < t[3] + g && box[3] > t[1] - g)) continue;
        placed.push(box);
        out.set(v.key, { dx, dy, w });
        break;
      }
    }
    return out;
  }, [visitors, orders, k]);

  return (
    <div className="lv-map-inner" ref={boxRef} style={{ "--lv-ar": W / H }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Map of Pakistan with live visitors and today's orders"
      >
        <defs>
          <pattern id="lv-dots" width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="4.5" cy="4.5" r="1.6" className="lv-dot-fill" />
          </pattern>
          <clipPath id="lv-land">
            {RINGS.map((r) => (
              <path key={r.id} d={r.d} />
            ))}
          </clipPath>
        </defs>

        <g className="lv-land">
          {RINGS.map((r) => (
            <path key={r.id} d={r.d} />
          ))}
        </g>
        <rect x="0" y="0" width={W} height={H} fill="url(#lv-dots)" clipPath="url(#lv-land)" />
        <g className="lv-borders">
          {RINGS.map((r) => (
            <path key={r.id} d={r.d} />
          ))}
        </g>
        <g className="lv-prov-label" aria-hidden>
          {LABELS.map((l) => {
            const [x, y] = project(l.lat, l.lng);
            return (
              <text
                key={l.text}
                x={x}
                y={y}
                textAnchor="middle"
                style={{
                  fontSize: 9.5 * k,
                  letterSpacing: 1.6 * k,
                  strokeWidth: 3 * k,
                }}
              >
                {l.text}
              </text>
            );
          })}
        </g>

        {/* Today's orders */}
        <g>
          {orders.map((c) => (
            <circle
              key={`o-${c.city}`}
              cx={c.x}
              cy={c.y}
              r={c.r * k}
              className="lv-order"
              onMouseEnter={() => setHover({ kind: "order", ...c })}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </g>

        {/* The shop */}
        <g transform={`translate(${fmt(sx)},${fmt(sy)}) scale(${k.toFixed(3)})`} aria-label="CrazzyCars shop, Gujranwala">
          <line x1="0" y1="0" x2={badge.px} y2={badge.py} className="lv-shop-pole" />
          <rect x={badge.x} y={badge.y} width="96" height="28" rx="7" className="lv-shop-badge" />
          <image
            href="/brand/crazzycars-logo.png"
            x={badge.x + 6}
            y={badge.y + 4}
            width="84"
            height="20"
            preserveAspectRatio="xMidYMid meet"
          />
          <circle r="4" className="lv-shop-pin" />
        </g>

        {/* People on the website now */}
        <g>
          {visitors.map((v) => (
            <g
              key={`v-${v.key}`}
              transform={`translate(${fmt(v.x)},${fmt(v.y)}) scale(${k.toFixed(3)})`}
              onMouseEnter={() => setHover({ kind: "visitor", ...v })}
              onMouseLeave={() => setHover(null)}
              className="lv-visitor"
            >
              <circle r="14" className="lv-hit" />
              <circle r="5.5" className="lv-pulse" />
              <circle r="5.5" className="lv-live" />
            </g>
          ))}
        </g>
        {/* City names on top of every dot */}
        <g className="lv-chips" aria-hidden>
          {visitors.map((v) => {
            const c = chips.get(v.key);
            if (!c) return null;
            return (
              <g
                key={`c-${v.key}`}
                className="lv-chip"
                transform={`translate(${fmt(v.x)},${fmt(v.y)}) scale(${k.toFixed(3)}) translate(${fmt(c.dx)},${fmt(c.dy)})`}
              >
                <rect x="0" y="0" width={c.w} height="20" rx="10" />
                <text x="9" y="14">
                  {v.city} <tspan className="lv-chip-n">{v.count}</tspan>
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {hover ? (
        <div
          className="dsh-tip lv-tip"
          style={{
            left: `${(hover.x / W) * 100}%`,
            top: `${(hover.y / H) * 100}%`,
          }}
          role="status"
        >
          <div className="font-semibold">{hover.city}</div>
          {hover.kind === "visitor" ? (
            <div>{hover.count} on the website now</div>
          ) : (
            <div>
              {hover.orders} {hover.orders === 1 ? "order" : "orders"} today
              {hover.sales != null ? ` · Rs ${Math.round(hover.sales).toLocaleString("en-PK")}` : ""}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
