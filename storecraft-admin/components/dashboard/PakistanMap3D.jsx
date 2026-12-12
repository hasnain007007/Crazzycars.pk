/**
 * Pakistan orders map with real depth, in plain SVG (no WebGL library).
 *
 * Reads at a glance:
 *  - the country is a quiet grey slab, provinces named on the ground
 *  - every city with orders is a blue 3D column: taller column = more orders (or sales)
 *  - thin moving lines = parcels going out from the CrazzyCars shop in Gujranwala
 *  - green ring on the ground = people on the website right now
 * "Map" switches to a flat top-down view with sized circles. Drag turns the 3D view.
 * Reduced-motion users get the finished picture with no animation.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PK_PROVINCES, provinceAt } from "@/lib/pkProvinces";

/* ── Flat layout (equirectangular, x squeezed by cos 30° so Pakistan isn't stretched) ── */
const W = 420;
const PAD = 8;
const KX = Math.cos((30 * Math.PI) / 180);
const B = (() => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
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
const S = (W - PAD * 2) / (B.maxX - B.minX);
const H = Math.round((B.maxY - B.minY) * S + PAD * 2);
const CX = W / 2;
const CY = H / 2;
export const flat = (lat, lng) => [PAD + (lng * KX - B.minX) * S, PAD + (-lat - B.minY) * S];
const RINGS = PK_PROVINCES.map((p) => ({ id: p.id, name: p.name, pts: p.ring.map(([lng, lat]) => flat(lat, lng)) }));

/** CrazzyCars shop — Block A6, Citi Housing, Gujranwala (config/store-nap.js). */
export const SHOP = { name: "Gujranwala", lat: 32.0729838, lng: 74.1939213 };

/** Province names written on the ground (hand-placed in open space). */
const PROVINCE_LABELS = [
  { id: "PB", text: "PUNJAB", lat: 30.75, lng: 70.75 },
  { id: "SD", text: "SINDH", lat: 26.75, lng: 67.55 },
  { id: "BA", text: "BALOCHISTAN", lat: 28.15, lng: 65.2 },
  { id: "KP", text: "KHYBER PAKHTUNKHWA", lat: 35.55, lng: 71.95 },
  { id: "GB", text: "GILGIT-BALTISTAN", lat: 36.25, lng: 75.0 },
];

const SLAB = 8; // land thickness (map units)
const LIFT = 6; // hovered / selected province rises this much
const FOCAL = 2200; // gentle perspective so the shape stays true
const TILT_3D = 0.8; // ~46° away from straight down
const ASPECT = 1.3; // viewBox width ÷ height, fixed so the card never jumps
const HEX_R = 6.2; // column footprint radius
const COL_MIN = 3;
const COL_MAX = 76; // tallest city column
const STEM = 34; // shop flag pole height
const BADGE = { w: 92, h: 30 };
const ARC_COUNT = 8;

function camera(tilt, yaw) {
  const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw);
  return (x, y, z = 0) => {
    const X = x - CX;
    const Y = y - CY;
    const xr = X * cy - Y * sy;
    const yr = X * sy + Y * cy;
    const depth = yr * st + z * ct;
    const s = FOCAL / (FOCAL - depth);
    return [xr * s, (yr * ct - z * st) * s, s];
  };
}

const fmt = (n) => n.toFixed(1);
const poly = (pts) => `M${pts.map((p) => `${fmt(p[0])},${fmt(p[1])}`).join("L")}Z`;

/** Land walls between heights z0..z1, split into 3 shade buckets by facing. */
function walls(P, pts, z0, z1, out) {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ta = P(a[0], a[1], z1), tb = P(b[0], b[1], z1), bb = P(b[0], b[1], z0), ba = P(a[0], a[1], z0);
    const dx = tb[0] - ta[0];
    const dy = tb[1] - ta[1];
    const len = Math.hypot(dx, dy) || 1;
    const shade = (dx / len) * 0.7 + (dy / len) * 0.3;
    out[shade > 0.35 ? 0 : shade > -0.35 ? 1 : 2].push(poly([ta, tb, bb, ba]));
  }
}

/** Light comes from the west and slightly toward the viewer. */
const LIGHT = [-0.8, 0.6];
const HEX = Array.from({ length: 6 }, (_, k) => {
  const a = ((60 * k + 30) * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a)];
});
const HEX_NORMALS = Array.from({ length: 6 }, (_, k) => {
  const a = ((60 * k + 60) * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a)];
});

/** A hexagonal column at flat (x,y), from z0 up to z1: side faces back-to-front, then the top. */
function column(P, x, y, z0, z1) {
  const ring = HEX.map(([cx, cy]) => [x + cx * HEX_R, y + cy * HEX_R]);
  const sides = [];
  for (let k = 0; k < 6; k++) {
    const a = ring[k];
    const b = ring[(k + 1) % 6];
    const n = HEX_NORMALS[k];
    const lit = n[0] * LIGHT[0] + n[1] * LIGHT[1];
    const mid = P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2);
    sides.push({
      d: poly([P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1)]),
      shade: lit > 0.5 ? 1 : lit > -0.2 ? 2 : 3,
      s: mid[2],
    });
  }
  sides.sort((p, q) => p.s - q.s);
  return { sides, top: poly(ring.map(([rx, ry]) => P(rx, ry, z1))) };
}

/** Projected circle on the ground (for the "on the website now" ring). */
function groundRing(P, x, y, z, r) {
  const pts = [];
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    pts.push(P(x + Math.cos(a) * r, y + Math.sin(a) * r, z));
  }
  return poly(pts);
}

function useTween(target, ms, reduced, delay = 0) {
  const [v, setV] = useState(target);
  const valRef = useRef(target);
  useEffect(() => {
    let raf;
    const from = valRef.current;
    const t0 = performance.now() + (reduced ? 0 : delay);
    const step = (now) => {
      const k = reduced ? 1 : Math.max(0, Math.min(1, (now - t0) / ms));
      const e = 1 - Math.pow(1 - k, 3);
      const next = from + (target - from) * e;
      valRef.current = next;
      setV(next);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduced, delay]);
  return v;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    const id = setTimeout(on, 0);
    mq.addEventListener?.("change", on);
    return () => {
      clearTimeout(id);
      mq.removeEventListener?.("change", on);
    };
  }, []);
  return reduced;
}

const clamp01 = (n) => Math.max(0, Math.min(1, n));

/** Grow a box to the fixed aspect ratio, centred. */
function fitBox(x0, y0, x1, y1) {
  let vw = x1 - x0;
  let vh = y1 - y0;
  if (vw / vh > ASPECT) {
    const nh = vw / ASPECT;
    y0 -= (nh - vh) / 2;
    vh = nh;
  } else {
    const nw = vh * ASPECT;
    x0 -= (nw - vw) / 2;
    vw = nw;
  }
  return [x0, y0, vw, vh];
}

/** Ease the visible frame toward `target` (zooming in/out of a province). */
function useSmoothBox(target, reduced) {
  const [box, setBox] = useState(target);
  const cur = useRef(target);
  const key = target.map((n) => n.toFixed(1)).join(",");
  useEffect(() => {
    let raf;
    const from = cur.current;
    const to = key.split(",").map(Number);
    const t0 = performance.now();
    const step = (now) => {
      const k = reduced ? 1 : Math.min(1, (now - t0) / 650);
      const e = 1 - Math.pow(1 - k, 3);
      const next = from.map((v, i) => v + (to[i] - v) * e);
      cur.current = next;
      setBox(next);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key, reduced]);
  return box;
}
const overlaps = (b, o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1];

/**
 * @param {object} props
 * @param {Array<{key,city,lat,lng,orders,booked}>} props.cities
 * @param {(c:object)=>number} props.value          what the column height shows
 * @param {(c:object)=>string} props.formatValue    short label next to the city name
 * @param {(c:object, liveCount:number)=>React.ReactNode} props.renderTip  hover card body
 * @param {Array<{city,lat,lng,count}>} props.live
 * @param {"3d"|"flat"} props.mode
 * @param {{kind:"city"|"province", id:string}|null} props.selected
 */
export function PakistanMap3D({ cities, value, formatValue, renderTip, live, mode, selected, onSelect, onClear, onHover, measureLabel }) {
  const reduced = usePrefersReducedMotion();
  const wrapRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [hoverProv, setHoverProv] = useState(null);
  const [hoverCity, setHoverCity] = useState(null);
  const [yawDrag, setYawDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [lastLift, setLastLift] = useState(null);
  const drag = useRef(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const is3d = mode === "3d";
  const tilt = useTween(visible && is3d ? TILT_3D : 0, 1000, reduced);
  const yaw = useTween(visible && is3d ? yawDrag : 0, dragging ? 1 : 600, reduced);
  const grow = useTween(visible ? 1 : 0, 1100, reduced, 350);
  const liftId = selected?.kind === "province" ? selected.id : hoverProv;
  const lift = useTween(liftId ? 1 : 0, 240, reduced);
  const lifted = liftId || lastLift;
  const depth = tilt / TILT_3D; // 0 flat … 1 full 3D

  const ranked = useMemo(
    () => cities.filter((c) => c.lat != null && c.lng != null && value(c) > 0).sort((a, b) => value(b) - value(a)),
    [cities, value]
  );
  const maxV = Math.max(1, ...ranked.map(value));
  // Province in focus: the selected province, or the province of the selected city.
  const focusId = useMemo(() => {
    if (!selected) return null;
    if (selected.kind === "province") return selected.id;
    const c = cities.find((x) => x.key === selected.id);
    return c && c.lat != null ? provinceAt(c.lat, c.lng) : null;
  }, [selected, cities]);
  const liveByKey = useMemo(() => new Map((live || []).map((l) => [String(l.city || "").toLowerCase(), l])), [live]);

  /* Land + camera */
  const scene = useMemo(() => {
    const P = camera(tilt, yaw);
    const slab = SLAB * Math.max(0.15, depth);
    const shadowPaths = RINGS.map((r) => poly(r.pts.map(([x, y]) => P(x, y, 0))));
    const wallBuckets = [[], [], []];
    for (const r of RINGS) walls(P, r.pts, 0, slab, wallBuckets);
    const tops = RINGS.map((r) => ({ id: r.id, name: r.name, d: poly(r.pts.map(([x, y]) => P(x, y, slab))) }));
    let raised = null;
    if (lifted && lift > 0.01) {
      const r = RINGS.find((x) => x.id === lifted);
      if (r) {
        const z1 = slab + LIFT * lift * Math.max(0.35, depth);
        const wb = [[], [], []];
        walls(P, r.pts, slab, z1, wb);
        raised = { id: r.id, name: r.name, walls: wb.map((b) => b.join("")), d: poly(r.pts.map(([x, y]) => P(x, y, z1))), z: z1 };
      }
    }
    // Fixed frame: land + full-height columns + shop flag (not the growing heights, so nothing jumps).
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const add = ([sx, sy]) => {
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    };
    for (const r of RINGS) for (const [x, y] of r.pts) { add(P(x, y, 0)); add(P(x, y, slab)); }
    for (const c of ranked.slice(0, 12)) {
      const [x, y] = flat(c.lat, c.lng);
      add(P(x, y, slab + (COL_MIN + (value(c) / maxV) * (COL_MAX - COL_MIN)) * depth + 11));
    }
    {
      const [hx, hy] = flat(SHOP.lat, SHOP.lng);
      const t = P(hx, hy, slab + STEM * depth);
      const u0 = (x1 - x0) / W || 1;
      add([t[0] + (26 + BADGE.w) * u0, t[1] - (BADGE.h / 2 + 4) * u0]);
    }
    const pad = 6;
    const full = fitBox(x0 - pad, y0 - pad, x1 + pad, y1 + pad + 4);
    // Zoomed frame around one province (its land + its columns), when one is in focus.
    let focus = null;
    if (focusId) {
      const r = RINGS.find((x) => x.id === focusId);
      if (r) {
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
        const addF = ([sx, sy]) => {
          a0 = Math.min(a0, sx); a1 = Math.max(a1, sx); b0 = Math.min(b0, sy); b1 = Math.max(b1, sy);
        };
        for (const [x, y] of r.pts) { addF(P(x, y, 0)); addF(P(x, y, slab)); }
        for (const c of ranked) {
          if (provinceAt(c.lat, c.lng) !== focusId) continue;
          const [x, y] = flat(c.lat, c.lng);
          addF(P(x, y, slab + (COL_MIN + (value(c) / maxV) * (COL_MAX - COL_MIN)) * depth + 11));
        }
        const m = Math.max(a1 - a0, b1 - b0) * 0.08 + 6;
        const fb = fitBox(a0 - m, b0 - m, a1 + m, b1 + m);
        // never zoom in more than ~2.6x (tiny territories like Islamabad)
        if (fb[2] < full[2] / 2.6) {
          const cx = fb[0] + fb[2] / 2, cy = fb[1] + fb[3] / 2, w = full[2] / 2.6, h = w / ASPECT;
          focus = [cx - w / 2, cy - h / 2, w, h];
        } else {
          focus = fb;
        }
      }
    }
    return { P, slab, shadowPaths, walls: wallBuckets.map((b) => b.join("")), tops, raised, full, focus };
  }, [tilt, yaw, depth, lift, lifted, ranked, value, maxV, focusId]);
  const { P, slab } = scene;
  const box = useSmoothBox(scene.focus || scene.full, reduced);
  const zoomed = Boolean(scene.focus);
  const u = box[2] / W;
  const raisedId = scene.raised?.id;
  const raisedZ = scene.raised?.z;

  /* City columns (3D) and circles (flat) */
  const cols = useMemo(() => {
    return ranked
      .map((c, rank) => {
        const [x, y] = flat(c.lat, c.lng);
        const g = clamp01((grow - Math.min(rank, 12) * 0.035) / 0.58);
        const ge = 1 - Math.pow(1 - g, 3);
        const full = COL_MIN + (value(c) / maxV) * (COL_MAX - COL_MIN);
        const z0 = slab;
        const z1 = slab + Math.max(0.6, full * depth * ge);
        const base = P(x, y, z0);
        const top = P(x, y, z1);
        return {
          c,
          rank,
          z1,
          base,
          top,
          geo: depth > 0.04 ? column(P, x, y, z0, z1) : null,
          bubble: (2.4 + Math.sqrt(value(c) / maxV) * 11) * base[2] * ge,
        };
      })
      .sort((a, b) => a.base[2] - b.base[2]); // far first
  }, [ranked, grow, value, maxV, slab, depth, P]);

  /* Delivery lines from the shop to the busiest cities */
  const [shopX, shopY] = flat(SHOP.lat, SHOP.lng);
  const arcs = useMemo(() => {
    const byKey = new Map(cols.map((k) => [k.c.key || k.c.city, k]));
    return ranked
      .filter((c) => {
        const [cx, cy] = flat(c.lat, c.lng);
        return Math.hypot(cx - shopX, cy - shopY) > 8;
      })
      .slice(0, ARC_COUNT)
      .map((c, i) => {
        const col = byKey.get(c.key || c.city);
        const [cx, cy] = flat(c.lat, c.lng);
        const dist = Math.hypot(cx - shopX, cy - shopY);
        const zEnd = col ? col.z1 : slab;
        const apex = (12 + dist * 0.3) * Math.max(0.2, depth);
        const pts = [];
        for (let k = 0; k <= 30; k++) {
          const t = k / 30;
          const z = slab + (zEnd - slab) * t + 4 * t * (1 - t) * apex;
          const p = P(shopX + (cx - shopX) * t, shopY + (cy - shopY) * t, z);
          pts.push(`${fmt(p[0])},${fmt(p[1])}`);
        }
        return { key: c.key || c.city, d: `M${pts.join("L")}`, i };
      });
  }, [ranked, cols, shopX, shopY, slab, depth, P]);

  /* People on the website now: rings on the ground */
  const liveRings = useMemo(
    () =>
      (live || []).map((l) => {
        const [x, y] = flat(l.lat, l.lng);
        const r = HEX_R + 2.5 + Math.min(4, l.count) * 0.6;
        return { key: l.city, d: groundRing(P, x, y, slab + 0.2, r) };
      }),
    [live, P, slab]
  );

  /* Shop flag */
  const shopGround = P(shopX, shopY, slab);
  const shopTop = P(shopX, shopY, slab + STEM * depth + 6 * (1 - depth));
  const FLAG_DX = 22; // badge sits clear of the Lahore / Sialkot columns next to the shop
  const bx = shopTop[0] + FLAG_DX * u;
  const by = shopTop[1] - (BADGE.h / 2) * u;
  const badge = [bx, by, BADGE.w * u, BADGE.h * u];

  /* Labels: city + number above the tallest columns, never on top of each other */
  const labels = useMemo(() => {
    const taken = [[bx - 2 * u, by - 2 * u, bx + (BADGE.w + 2) * u, by + (BADGE.h + 2) * u]];
    const out = [];
    const byRank = [...cols].sort((a, b) => a.rank - b.rank);
    for (const k of byRank) {
      if (out.length >= (zoomed ? 12 : 7)) break;
      if (/gujranwala/i.test(k.c.city)) continue; // the shop flag already says Gujranwala
      const name = k.c.city;
      const val = formatValue ? formatValue(k.c) : "";
      const w = name.length * 5.7 * u + (val ? (val.length * 5.2 + 4) * u : 0);
      const hgt = 12 * u;
      const ax = depth > 0.04 ? k.top[0] : k.base[0];
      const ay = depth > 0.04 ? k.top[1] : k.base[1] - k.bubble;
      // skip cities outside the visible frame (when zoomed into a province)
      if (ax < box[0] + 4 * u || ax > box[0] + box[2] - 4 * u || ay < box[1] + hgt || ay > box[1] + box[3]) continue;
      const tries = [
        [ax - w / 2, ay - 5 * u - hgt],
        [ax + 7 * u, ay - hgt / 2 - 2 * u],
        [ax - 7 * u - w, ay - hgt / 2 - 2 * u],
      ];
      for (const [lx, ly] of tries) {
        const lb = [lx, ly, lx + w, ly + hgt];
        if (lx < box[0] || lx + w > box[0] + box[2]) continue;
        if (taken.some((o) => overlaps(lb, o))) continue;
        taken.push(lb);
        out.push({ key: k.c.key || name, name, val, x: lx, y: ly + hgt - 3 * u });
        break;
      }
    }
    return { list: out, taken };
  }, [cols, formatValue, depth, u, bx, by, zoomed, box]);

  /* Province names: only where they don't touch a city label, column or the shop flag */
  const provLabels = useMemo(() => {
    const blockers = [...labels.taken];
    for (const k of cols) {
      const r = HEX_R * u * k.base[2] + 2 * u;
      const topY = depth > 0.04 ? k.top[1] : k.base[1] - k.bubble;
      blockers.push([k.base[0] - Math.max(r, k.bubble), topY - 2 * u, k.base[0] + Math.max(r, k.bubble), k.base[1] + r]);
    }
    const sq = depth > 0.04 ? Math.max(0.55, Math.cos(tilt)) : 1;
    return PROVINCE_LABELS.map((p) => {
      const [x, y] = flat(p.lat, p.lng);
      const [sx, sy, s] = P(x, y, raisedId === p.id ? raisedZ : slab);
      const fs = 7.2 * u * s;
      const w = p.text.length * (fs * 0.68 + 1.4 * u);
      const h = fs * sq;
      return { ...p, x: sx, y: sy, fs, box: [sx - w / 2, sy - h, sx + w / 2, sy + 1 * u] };
    }).filter((p) => !blockers.some((b) => overlaps(p.box, b)));
  }, [P, slab, raisedId, raisedZ, labels, cols, depth, tilt, u]);

  const isSel = (kind, id) => selected && selected.kind === kind && selected.id === id;
  const hoverCol = hoverCity ? cols.find((k) => (k.c.key || k.c.city) === hoverCity) : null;

  const onPointerDown = (e) => {
    if (!is3d || e.pointerType !== "mouse") return;
    drag.current = { x: e.clientX, start: yawDrag, moved: false };
    setDragging(true);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 3) drag.current.moved = true;
    setYawDrag(Math.max(-0.6, Math.min(0.6, drag.current.start + dx / 280)));
  };
  const endDrag = () => {
    // Let the click that ends a drag see `moved`, then clear.
    setTimeout(() => {
      drag.current = null;
    }, 0);
    setDragging(false);
  };

  const tipPos = hoverCol
    ? {
        left: `${((hoverCol.top[0] - box[0]) / box[2]) * 100}%`,
        top: `${(((depth > 0.04 ? hoverCol.top[1] : hoverCol.base[1] - hoverCol.bubble) - box[1]) / box[3]) * 100}%`,
      }
    : null;
  const tilted = depth > 0.04;
  const squash = fmt(Math.max(0.55, Math.cos(tilt)));

  return (
    <div ref={wrapRef} className="relative">
      <svg
        viewBox={box.map(fmt).join(" ")}
        className={`block h-auto w-full select-none ${is3d ? (dragging ? "cursor-grabbing" : "cursor-grab") : ""}`}
        style={{ aspectRatio: `${ASPECT}`, touchAction: "pan-y" }}
        role="img"
        aria-label="Map of Pakistan: a column for each city with orders, and the CrazzyCars shop in Gujranwala"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => setYawDrag(0)}
        onMouseLeave={() => {
          endDrag();
          setHoverProv(null);
          setHoverCity(null);
          onHover?.(null);
        }}
      >
        <defs>
          <filter id="pk-soft" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={7 * u} />
          </filter>
          <filter id="pk-card" x="-20%" y="-30%" width="140%" height="190%">
            <feDropShadow dx="0" dy={1.2 * u} stdDeviation={1.8 * u} floodColor="#0b1220" floodOpacity="0.18" />
          </filter>
        </defs>

        {/* Soft shadow under the country */}
        <g opacity={0.14 * depth} transform={`translate(0 ${fmt(12 * depth * u)})`} filter="url(#pk-soft)">
          {scene.shadowPaths.map((d, i) => (
            <path key={i} d={d} fill="#0b1220" />
          ))}
        </g>

        {/* Land */}
        <path d={scene.walls[0]} fill="var(--m-wall-1)" />
        <path d={scene.walls[1]} fill="var(--m-wall-2)" />
        <path d={scene.walls[2]} fill="var(--m-wall-3)" />
        {scene.tops.map((t) => (
          <path
            key={t.id}
            d={t.d}
            fill={isSel("province", t.id) ? "var(--m-land-sel)" : hoverProv === t.id ? "var(--m-land-hi)" : "var(--m-land)"}
            stroke="var(--m-edge)"
            strokeWidth={1.2 * u}
            strokeLinejoin="round"
            style={{ cursor: "pointer", transition: "fill .15s" }}
            onMouseEnter={() => {
              setHoverProv(t.id);
              setHoverCity(null);
              setLastLift(t.id);
              onHover?.({ kind: "province", id: t.id, name: t.name });
            }}
            onClick={() => !drag.current?.moved && onSelect?.({ kind: "province", id: t.id })}
          />
        ))}
        {scene.raised ? (
          <g style={{ pointerEvents: "none" }}>
            <path d={scene.raised.walls[0]} fill="var(--m-wall-1)" />
            <path d={scene.raised.walls[1]} fill="var(--m-wall-2)" />
            <path d={scene.raised.walls[2]} fill="var(--m-wall-3)" />
            <path
              d={scene.raised.d}
              fill={isSel("province", scene.raised.id) ? "var(--m-land-sel)" : "var(--m-land-hi)"}
              stroke="var(--m-edge)"
              strokeWidth={1.2 * u}
              strokeLinejoin="round"
            />
          </g>
        ) : null}

        {/* Province names on the ground */}
        <g style={{ pointerEvents: "none" }}>
          {provLabels.map((p) => (
            <text
              key={p.id}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              fontSize={p.fs}
              fontWeight={600}
              letterSpacing={1.4 * u}
              fill="var(--m-prov)"
              transform={tilted ? `translate(${fmt(p.x)} ${fmt(p.y)}) scale(1 ${squash}) translate(${fmt(-p.x)} ${fmt(-p.y)})` : undefined}
            >
              {p.text}
            </text>
          ))}
        </g>

        {/* People on the website now */}
        <g style={{ pointerEvents: "none" }}>
          {liveRings.map((l) => (
            <g key={`live-${l.key}`}>
              <path d={l.d} fill="var(--d-ok)" fillOpacity={0.1} stroke="var(--d-ok)" strokeOpacity={0.85} strokeWidth={1.1 * u} />
              {!reduced ? <path d={l.d} fill="none" stroke="var(--d-ok)" strokeWidth={1.2 * u} className="pk-ping" /> : null}
            </g>
          ))}
        </g>

        {/* City columns / circles, far to near */}
        {cols.map((k) => {
          const key = k.c.key || k.c.city;
          const sel = isSel("city", k.c.key);
          const hot = hoverCity === key;
          return (
            <g
              key={key}
              style={{ cursor: "pointer" }}
              onMouseEnter={() => {
                setHoverCity(key);
                setHoverProv(null);
                onHover?.({ kind: "city", id: k.c.key, ...k.c });
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (!drag.current?.moved) onSelect?.({ kind: "city", id: k.c.key });
              }}
            >
              {k.geo ? (
                <g opacity={clamp01(depth * 1.5)}>
                  <ellipse
                    cx={k.base[0] + 2.5 * u}
                    cy={k.base[1] + 1.2 * u}
                    rx={HEX_R * 1.35 * u * k.base[2]}
                    ry={HEX_R * 0.7 * u * k.base[2]}
                    fill="#0b1220"
                    opacity={0.16}
                  />
                  {k.geo.sides.map((f, i) => (
                    <path
                      key={i}
                      d={f.d}
                      fill={sel ? "var(--m-col-sel)" : `var(--m-col-${f.shade})`}
                      stroke={sel ? "var(--m-col-sel)" : `var(--m-col-${f.shade})`}
                      strokeWidth={0.3 * u}
                      strokeLinejoin="round"
                    />
                  ))}
                  <path
                    d={k.geo.top}
                    fill={sel ? "var(--m-col-sel)" : hot ? "var(--m-col-1)" : "var(--m-col-top)"}
                    stroke="var(--m-edge)"
                    strokeOpacity={0.55}
                    strokeWidth={0.6 * u}
                    strokeLinejoin="round"
                  />
                </g>
              ) : null}
              {depth < 0.5 ? (
                <circle
                  cx={k.base[0]}
                  cy={k.base[1]}
                  r={Math.max(0.1, k.bubble)}
                  fill={sel ? "var(--m-col-sel)" : "var(--m-col-2)"}
                  fillOpacity={(hot ? 0.95 : 0.78) * clamp01(1 - depth * 2)}
                  stroke="var(--m-edge)"
                  strokeWidth={1.1 * u}
                  strokeOpacity={clamp01(1 - depth * 2)}
                />
              ) : null}
              {/* generous invisible hit area */}
              <circle
                cx={k.base[0]}
                cy={tilted ? (k.base[1] + k.top[1]) / 2 : k.base[1]}
                r={Math.max(7 * u, tilted ? (k.base[1] - k.top[1]) / 2 + 3 * u : k.bubble + 3 * u)}
                fill="transparent"
              />
            </g>
          );
        })}

        {/* Parcels leaving the shop */}
        <g style={{ pointerEvents: "none" }}>
          {arcs.map((a) => (
            <g key={a.key} opacity={clamp01(grow * 1.6 - 0.6)}>
              <path d={a.d} fill="none" stroke="var(--m-arc)" strokeOpacity={0.35} strokeWidth={1 * u} />
              {!reduced ? (
                <path
                  d={a.d}
                  fill="none"
                  pathLength={100}
                  className="pk-flow"
                  stroke="var(--m-comet)"
                  strokeWidth={1.9 * u}
                  strokeLinecap="round"
                  style={{ animationDelay: `${(a.i * 0.41) % 3.2}s` }}
                />
              ) : null}
            </g>
          ))}
        </g>

        {/* City labels */}
        <g style={{ pointerEvents: "none" }}>
          {labels.list.map((l) => (
            <text
              key={`lb-${l.key}`}
              x={l.x}
              y={l.y}
              fontSize={10 * u}
              stroke="var(--d-surface)"
              strokeWidth={3.2 * u}
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              <tspan fontWeight={650} fill="var(--m-label)">{l.name}</tspan>
              {l.val ? (
                <tspan dx={3.5 * u} fontWeight={500} fill="var(--d-sub)">
                  {l.val}
                </tspan>
              ) : null}
            </text>
          ))}
        </g>

        {/* The shop: red pin, pole, logo flag */}
        <g style={{ pointerEvents: "none" }}>
          {!reduced ? (
            <path d={groundRing(P, shopX, shopY, slab + 0.2, 5)} fill="none" stroke="#d71920" strokeWidth={1.2 * u} className="pk-ping pk-ping-slow" />
          ) : null}
          <line x1={shopGround[0]} y1={shopGround[1]} x2={shopTop[0]} y2={shopTop[1]} stroke="var(--m-label)" strokeOpacity={0.75} strokeWidth={1.1 * u} strokeLinecap="round" />
          <line x1={shopTop[0]} y1={shopTop[1]} x2={badge[0]} y2={shopTop[1]} stroke="var(--m-label)" strokeOpacity={0.75} strokeWidth={1.1 * u} />
          <circle cx={shopGround[0]} cy={shopGround[1]} r={2.8 * u} fill="#d71920" stroke="#fff" strokeWidth={1.1 * u} />
          <g filter="url(#pk-card)" transform={`translate(${fmt(badge[0])} ${fmt(badge[1])})`}>
            <rect width={badge[2]} height={badge[3]} rx={7 * u} fill="#fff" stroke="rgba(0,0,0,.1)" strokeWidth={0.7 * u} />
            <image href="/brand/crazzycars-logo.png" x={6 * u} y={3.2 * u} width={(BADGE.w - 12) * u} height={15 * u} preserveAspectRatio="xMidYMid meet" />
            <text x={(BADGE.w / 2) * u} y={(BADGE.h - 4.6) * u} textAnchor="middle" fontSize={7.2 * u} fontWeight={600} fill="#5c5f62">
              Our shop · Gujranwala
            </text>
          </g>
        </g>
      </svg>

      {zoomed && onClear ? (
        <button
          type="button"
          onClick={onClear}
          className="absolute top-1 left-1 inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[12px] font-medium shadow-sm"
          style={{ background: "var(--d-surface)", borderColor: "var(--d-border-strong)", color: "var(--d-text)" }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
            <path d="M7.5 2.5 4 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          All of Pakistan
        </button>
      ) : null}

      {/* Hover card */}
      {hoverCol && renderTip ? (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full pb-2" style={tipPos} role="tooltip">
          <div className="dsh-tip min-w-[160px]">
            {renderTip(hoverCol.c, liveByKey.get(String(hoverCol.c.city || "").toLowerCase())?.count || 0)}
          </div>
        </div>
      ) : null}
      <span className="sr-only">{measureLabel}</span>
    </div>
  );
}
