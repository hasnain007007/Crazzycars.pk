/**
 * Pakistan in 3D (WebGL / three.js) for the dashboard Live Map.
 *
 *  - Provinces are extruded; height + colour = that province's share (orders, sales or live visitors).
 *  - Each city is a light column: height = orders/sales, colour = delivery success.
 *  - Arcs fly from the shop (Sialkot) to the cities that ordered; packets travel along them.
 *  - Live visitors pulse as sky-blue beacons.
 *
 * Loaded only through next/dynamic (ssr:false) from LiveMapSection, so three.js never ships to
 * other admin pages. Rendering pauses when the map is off-screen or the tab is hidden.
 */
"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { PK_PROVINCES } from "@/lib/pkProvinces";

/* ───────────── projection: lat/lng → map units (x east, z south) ───────────── */
const LNG0 = 69.3;
const LAT0 = 30.3;
const KX = Math.cos((LAT0 * Math.PI) / 180);
const S = 0.62;
export function project(lat, lng) {
  return [(lng - LNG0) * KX * S, -(lat - LAT0) * S];
}

export const HQ = { city: "Sialkot", lat: 32.49, lng: 74.53 };

const BASE_H = 0.1;
const MAX_EXTRA_H = 0.5;

export const SUCCESS_COLORS = { good: "#34d399", warn: "#fbbf24", bad: "#f87171", none: "#a5b4fc" };
export function successTone(rate) {
  if (rate == null) return "none";
  if (rate >= 85) return "good";
  if (rate >= 70) return "warn";
  return "bad";
}

/** Heat ramp for provinces: deep teal → emerald → mint → gold. */
const HEAT = ["#123a3c", "#0f6e5e", "#18a884", "#5ee6b8", "#f6c453"].map((c) => new THREE.Color(c));
export const HEAT_CSS = ["#123a3c", "#0f6e5e", "#18a884", "#5ee6b8", "#f6c453"];
function heatColor(t) {
  if (!(t > 0)) return new THREE.Color("#1f3b42");
  const x = Math.min(1, t) * (HEAT.length - 1);
  const i = Math.min(HEAT.length - 2, Math.floor(x));
  return HEAT[i].clone().lerp(HEAT[i + 1], x - i);
}

function ringCentroid(ring) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[i];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  a *= 0.5;
  return a ? [cx / (6 * a), cy / (6 * a)] : ring[0];
}

/* Manual nudges so province names sit inside the visible land. */
const LABEL_NUDGE = { PB: [0.2, -0.3], KP: [-0.25, 0.6], GB: [0.6, -0.4], AJK: [0.1, 0.2], ICT: [0, 0], SD: [0.3, 0], BA: [-0.4, 0] };

function glowTexture(inner = "rgba(255,255,255,1)", mid = "rgba(255,255,255,.35)") {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.25, mid);
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function disposeTree(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose?.();
    const m = o.material;
    if (Array.isArray(m)) m.forEach((x) => x.dispose?.());
    else m?.dispose?.();
  });
}

const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * @param {{
 *   cities: Array<{city:string,lat:number,lng:number,orders:number,booked:number,successRate:number|null}>,
 *   provinceValues: Record<string, number>,
 *   live: Array<{city:string,lat:number,lng:number,count:number}>,
 *   mode: "orders"|"sales"|"live",
 *   onHover?: (info: null | {kind:"city"|"province"|"live", key:string, x:number, y:number}) => void,
 *   onSelect?: (info: null | {kind:"city"|"province"|"live", key:string}) => void,
 *   onFail?: () => void,
 *   labels?: Array<{key:string, lat:number, lng:number, text:string, sub?:string, tone?:string}>,
 * }} props
 */
export const Pakistan3DMap = forwardRef(function Pakistan3DMap(
  { cities, provinceValues, live, mode, onHover, onSelect, onFail, labels },
  ref
) {
  const wrapRef = useRef(null);
  const labelRef = useRef(null);
  const stateRef = useRef(null);
  const propsRef = useRef({ onHover, onSelect });
  propsRef.current = { onHover, onSelect };
  const [ready, setReady] = useState(false);

  useImperativeHandle(ref, () => ({
    zoom(f) {
      const s = stateRef.current;
      if (!s) return;
      const off = s.camera.position.clone().sub(s.controls.target);
      const d = THREE.MathUtils.clamp(off.length() * f, 7, 30);
      off.setLength(d);
      s.camera.position.copy(s.controls.target).add(off);
      s.lastInteract = performance.now();
    },
    reset() {
      const s = stateRef.current;
      if (!s) return;
      s.fly = { from: s.camera.position.clone(), to: s.home.clone(), t0: performance.now(), dur: 900 };
      s.lastInteract = 0;
    },
    setAutoSpin(on) {
      if (stateRef.current) stateRef.current.autoSpin = !!on;
    },
  }));

  /* ───────────── one-time scene setup ───────────── */
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      onFail?.();
      return undefined;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.outline = "none";
    wrap.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog("#06121a", 20, 38);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    const HOME_DIR = new THREE.Vector3(0.02, 0.66, 0.75).normalize();
    const home = new THREE.Vector3();
    camera.position.set(0.2, 24, 3); // starts high, flies in
    const target = new THREE.Vector3(0.15, 0.25, 0.75);
    const fitHome = (aspect) => {
      // Distance that fits the country (≈10 × 7 units seen at this tilt) in both directions.
      const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const d = Math.max(5 / (tv * aspect), 3.6 / tv) * 1.3;
      home.copy(target).addScaledVector(HOME_DIR, d);
    };
    fitHome(1.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enableZoom = false; // page scroll stays free; zoom via buttons
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = 1.2;
    controls.rotateSpeed = 0.6;
    // One finger scrolls the page on phones; two fingers rotate the map.
    controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
    renderer.domElement.style.touchAction = "pan-y";

    /* lights */
    scene.add(new THREE.HemisphereLight("#bdf7ff", "#08131a", 0.9));
    const key = new THREE.DirectionalLight("#ffffff", 1.6);
    key.position.set(-6, 12, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight("#3ee0c0", 0.9);
    rim.position.set(8, 4, -10);
    scene.add(rim);

    /* ground: soft glow disc + polar grid + drifting dust */
    const glowTex = glowTexture("rgba(46,214,170,.55)", "rgba(20,120,110,.18)");
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(13, 64),
      new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    scene.add(ground);
    const grid = new THREE.PolarGridHelper(12, 24, 10, 96, "#1d5a55", "#123c3d");
    grid.position.y = -0.015;
    grid.material.transparent = true;
    grid.material.opacity = 0.35;
    scene.add(grid);

    const dustN = 260;
    const dustPos = new Float32Array(dustN * 3);
    for (let i = 0; i < dustN; i++) {
      const r = 2 + Math.random() * 10;
      const a = Math.random() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(a) * r;
      dustPos[i * 3 + 1] = Math.random() * 5;
      dustPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dot = glowTexture();
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ size: 0.09, map: dot, color: "#7ff5d6", transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    scene.add(dust);

    /* provinces (geometry fixed; height/colour set by the data effect) */
    const provGroup = new THREE.Group();
    scene.add(provGroup);
    const provinces = {};
    for (const p of PK_PROVINCES) {
      const shape = new THREE.Shape(p.ring.map(([lng, lat]) => {
        const [x, z] = project(lat, lng);
        return new THREE.Vector2(x, -z);
      }));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 1 });
      geo.rotateX(-Math.PI / 2);
      const top = new THREE.MeshStandardMaterial({ color: "#1a2b33", metalness: 0.25, roughness: 0.45, emissive: "#000000" });
      const side = new THREE.MeshBasicMaterial({ color: "#0c1c22" });
      const mesh = new THREE.Mesh(geo, [top, side]);
      mesh.scale.y = 0.001;
      mesh.userData = { kind: "province", key: p.id };
      provGroup.add(mesh);

      const pts = p.ring.map(([lng, lat]) => {
        const [x, z] = project(lat, lng);
        return new THREE.Vector3(x, 0, z);
      });
      const edge = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: "#8ff7dc", transparent: true, opacity: 0.85 })
      );
      provGroup.add(edge);
      const foot = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: "#2dd4bf", transparent: true, opacity: 0.25 })
      );
      foot.position.y = 0.002;
      provGroup.add(foot);

      const [clng, clat] = ringCentroid(p.ring);
      const [nx, nz] = LABEL_NUDGE[p.id] || [0, 0];
      const [lx, lz] = project(clat, clng);
      provinces[p.id] = { mesh, top, side, edge, h: 0.001, target: BASE_H, label: new THREE.Vector3(lx + nx, 0, lz + nz), name: p.name };
    }

    const dataGroup = new THREE.Group();
    scene.add(dataGroup);
    const liveGroup = new THREE.Group();
    scene.add(liveGroup);

    const s = {
      renderer, scene, camera, controls, provinces, dataGroup, liveGroup, home, dot,
      glowTex, packets: [], beacons: [], columns: [], labelsAnchors: [],
      fly: { from: camera.position.clone(), to: home.clone(), t0: performance.now() + 150, dur: reduced ? 1 : 1700 },
      lastInteract: 0, autoSpin: !reduced, reduced, visible: true, raf: 0, hoverKey: "", baseTheta: null,
    };
    stateRef.current = s;
    controls.addEventListener("start", () => {
      s.lastInteract = performance.now();
      s.fly = null;
    });

    /* size */
    const resize = () => {
      const w = wrap.clientWidth || 1;
      const h = wrap.clientHeight || 1;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = `${w}px`;
      renderer.domElement.style.height = `${h}px`;
      camera.aspect = w / h;
      // Narrow screens: pull back so the whole country fits.
      camera.fov = w < 560 ? 40 : 34;
      camera.updateProjectionMatrix();
      fitHome(w / h);
      const st = stateRef.current;
      if (st && !st.lastInteract && !st.fly) camera.position.copy(home);
      else if (st?.fly && st.fly.to !== home) st.fly.to = home.clone();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    /* picking */
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let lastPick = 0;
    const pick = (ev) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const targets = [...s.columns, ...s.beacons.map((b) => b.hit), ...Object.values(provinces).map((p) => p.mesh)];
      const hit = ray.intersectObjects(targets, false)[0];
      return hit ? { ...hit.object.userData, x: ev.clientX - r.left, y: ev.clientY - r.top, w: r.width } : null;
    };
    const onMove = (ev) => {
      const now = performance.now();
      if (now - lastPick < 40) return;
      lastPick = now;
      const info = pick(ev);
      s.hoverKey = info ? `${info.kind}:${info.key}` : "";
      renderer.domElement.style.cursor = info ? "pointer" : "grab";
      propsRef.current.onHover?.(info);
    };
    const onLeave = () => {
      s.hoverKey = "";
      propsRef.current.onHover?.(null);
    };
    let downAt = null;
    const onDown = (ev) => {
      downAt = [ev.clientX, ev.clientY];
    };
    const onUp = (ev) => {
      if (!downAt) return;
      const moved = Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]);
      downAt = null;
      if (moved > 6) return;
      const info = pick(ev);
      propsRef.current.onSelect?.(info ? { kind: info.kind, key: info.key } : null);
    };
    const el = renderer.domElement;
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);

    /* visibility: pause off-screen / hidden tab */
    const io = new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
    }, { threshold: 0.01 });
    io.observe(wrap);

    /* loop */
    const tmp = new THREE.Vector3();
    const sph = new THREE.Spherical();
    const t0 = performance.now();
    const loop = () => {
      s.raf = requestAnimationFrame(loop);
      if (!s.visible || document.hidden) return;
      const now = performance.now();
      const t = (now - t0) / 1000;

      // camera fly-in / reset
      if (s.fly && now >= s.fly.t0) {
        const k = easeOut((now - s.fly.t0) / s.fly.dur);
        camera.position.lerpVectors(s.fly.from, s.fly.to, k);
        if (k >= 1) {
          s.fly = null;
          s.baseTheta = null;
        }
      } else if (!s.fly && s.autoSpin && now - s.lastInteract > 5000) {
        // gentle idle sway around the north–south axis
        sph.setFromVector3(tmp.copy(camera.position).sub(controls.target));
        if (s.baseTheta == null) s.baseTheta = sph.theta;
        const want = s.baseTheta + Math.sin(t * 0.16) * 0.16;
        sph.theta += (want - sph.theta) * 0.02;
        camera.position.setFromSpherical(sph).add(controls.target);
      } else if (now - s.lastInteract <= 5000) {
        s.baseTheta = null;
      }
      controls.update();

      // provinces grow toward their target height
      for (const [id, p] of Object.entries(provinces)) {
        p.h += (p.target - p.h) * (s.reduced ? 1 : 0.06);
        p.mesh.scale.y = Math.max(0.001, p.h);
        p.edge.position.y = p.h + 0.003;
        const hot = s.hoverKey === `province:${id}`;
        p.top.emissiveIntensity += ((hot ? 0.55 : 0.12) - p.top.emissiveIntensity) * 0.15;
      }
      // columns rise after the provinces
      for (const c of s.columns) {
        const u = c.userData;
        const base = provinces[u.prov]?.h ?? BASE_H;
        u.grow += ((u.ready ? 1 : 0) - u.grow) * (s.reduced ? 1 : 0.05);
        const hh = Math.max(0.001, u.height * u.grow);
        c.scale.y = hh;
        c.position.y = base + hh / 2;
        if (u.cap) u.cap.position.y = base + hh + 0.02;
        const hot = s.hoverKey === `city:${u.key}`;
        c.material.emissiveIntensity += ((hot ? 2.2 : 1.1) - c.material.emissiveIntensity) * 0.2;
        if (u.cap) u.cap.scale.setScalar((hot ? 0.75 : 0.5) + Math.sin(t * 3 + u.phase) * 0.05);
      }
      // packets along arcs
      for (const pk of s.packets) {
        const k = (t * pk.speed + pk.offset) % 1;
        pk.curve.getPoint(k, pk.sprite.position);
        const fade = Math.sin(k * Math.PI);
        pk.sprite.material.opacity = 0.9 * fade;
        pk.sprite.scale.setScalar(0.22 + fade * 0.12);
      }
      // live beacons
      for (const b of s.beacons) {
        const base = provinces[b.prov]?.h ?? BASE_H;
        b.group.position.y = base + 0.01;
        b.rings.forEach((r, i) => {
          const k = ((t * 0.55 + i / b.rings.length + b.phase) % 1);
          r.scale.setScalar(1 + k * 3.2 * b.size);
          r.material.opacity = (1 - k) * 0.8;
        });
        b.core.scale.setScalar(0.35 + Math.sin(t * 4 + b.phase * 6) * 0.06);
      }
      dust.rotation.y = t * 0.015;
      dust.position.y = Math.sin(t * 0.3) * 0.08;

      renderer.render(scene, camera);

      // HTML labels follow their 3D anchors
      const box = labelRef.current;
      if (box) {
        const w = wrap.clientWidth;
        const h = wrap.clientHeight;
        const placed = [];
        for (const a of s.labelsAnchors) {
          const node = a.node && a.node.isConnected ? a.node : (a.node = box.querySelector(`[data-anchor="${a.id}"]`));
          if (!node) continue;
          const y = a.prov ? (provinces[a.prov]?.h ?? 0) + (a.lift || 0) : a.y || 0;
          tmp.set(a.x, y, a.z).project(camera);
          const px = ((tmp.x + 1) / 2) * w;
          const py = ((1 - tmp.y) / 2) * h;
          let hidden = tmp.z > 1 || tmp.x < -1.1 || tmp.x > 1.1 || tmp.y < -1.1 || tmp.y > 1.1;
          // City labels are in priority order: drop any that would overlap one already shown.
          if (!hidden) {
            const bw = node.offsetWidth || 80;
            const bh = node.offsetHeight || 24;
            const r = { l: px - bw / 2 - 3, r: px + bw / 2 + 3, t: py - bh - 3, b: py + 3 };
            if (placed.some((q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t)) hidden = true;
            else placed.push(r);
          }
          node.style.opacity = hidden ? "0" : "";
          node.style.transform = `translate(-50%, -100%) translate(${px}px, ${py}px)`;
        }
      }
    };
    loop();
    setReady(true);

    return () => {
      cancelAnimationFrame(s.raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      controls.dispose();
      disposeTree(scene);
      glowTex.dispose();
      dot.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
      el.remove();
      stateRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ───────────── data layers (rebuilt when data / mode change) ───────────── */
  useEffect(() => {
    const s = stateRef.current;
    if (!s || !ready) return;
    const { provinces, dataGroup, dot } = s;

    // province heights + colours
    const vals = provinceValues || {};
    const maxV = Math.max(0, ...Object.values(vals));
    for (const [id, p] of Object.entries(provinces)) {
      const v = Number(vals[id]) || 0;
      const k = maxV > 0 ? v / maxV : 0;
      p.target = BASE_H + Math.sqrt(k) * MAX_EXTRA_H;
      const col = heatColor(maxV > 0 ? 0.12 + k * 0.88 : 0);
      if (!(v > 0)) col.set("#1f3b42");
      p.top.color.copy(col);
      p.top.emissive.copy(col).multiplyScalar(0.6);
      p.side.color.copy(col).multiplyScalar(0.32);
    }

    // clear old layers
    disposeTree(dataGroup);
    dataGroup.clear();
    s.columns = [];
    s.packets = [];

    const provOf = (c) => c.prov || null;
    const list = (cities || []).filter((c) => c.lat != null && c.lng != null);
    const metric = mode === "sales" ? "booked" : "orders";
    const maxC = Math.max(1, ...list.map((c) => Number(c[metric]) || 0));
    const showColumns = mode !== "live";

    const colGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 16, 1, false);
    list.forEach((c, i) => {
      if (!showColumns) return;
      const v = Number(c[metric]) || 0;
      if (!(v > 0)) return;
      const [x, z] = project(c.lat, c.lng);
      const color = new THREE.Color(SUCCESS_COLORS[successTone(c.successRate)]);
      const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, metalness: 0.1, roughness: 0.3, transparent: true, opacity: 0.95 });
      const col = new THREE.Mesh(colGeo, mat);
      col.position.set(x, BASE_H, z);
      const cap = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      cap.scale.setScalar(0.5);
      cap.position.set(x, BASE_H, z);
      dataGroup.add(cap);
      col.userData = {
        kind: "city", key: c.city, prov: provOf(c), height: 0.15 + Math.sqrt(v / maxC) * 1.9, grow: 0,
        ready: false, cap, phase: i * 0.7,
      };
      setTimeout(() => { col.userData.ready = true; }, s.reduced ? 0 : 500 + i * 35);
      dataGroup.add(col);
      s.columns.push(col);
    });

    // arcs from the shop
    if (showColumns) {
      const [hx, hz] = project(HQ.lat, HQ.lng);
      const start = new THREE.Vector3(hx, 0.95, hz);
      const arcMat = new THREE.LineBasicMaterial({ color: "#7ff5d6", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
      list
        .filter((c) => c.city.toLowerCase() !== HQ.city.toLowerCase() && (Number(c[metric]) || 0) > 0)
        .slice(0, 22)
        .forEach((c, i) => {
          const [x, z] = project(c.lat, c.lng);
          const end = new THREE.Vector3(x, 0.95, z);
          const dist = start.distanceTo(end);
          const mid = start.clone().lerp(end, 0.5);
          mid.y += 0.6 + dist * 0.38;
          const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)), arcMat);
          dataGroup.add(line);
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#b6fff0", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
          dataGroup.add(sprite);
          s.packets.push({ curve, sprite, speed: 0.16 + (i % 5) * 0.025, offset: (i * 0.137) % 1 });
        });
      // HQ beacon (gold)
      const hqCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#f6c453", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      hqCore.scale.setScalar(0.9);
      hqCore.position.set(hx, 0.98, hz);
      dataGroup.add(hqCore);
    }

  }, [ready, cities, provinceValues, mode]);

  /* live beacons refresh every poll without touching the order layers */
  useEffect(() => {
    const s = stateRef.current;
    if (!s || !ready) return;
    const { liveGroup, dot } = s;
    disposeTree(liveGroup);
    liveGroup.clear();
    s.beacons = [];
    const ringGeo = new THREE.RingGeometry(0.07, 0.095, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const maxLive = Math.max(1, ...(live || []).map((l) => l.count));
    (live || []).forEach((l, i) => {
      const [x, z] = project(l.lat, l.lng);
      const group = new THREE.Group();
      group.position.set(x, BASE_H, z);
      const size = 0.7 + Math.sqrt(l.count / maxLive) * 0.6 * (mode === "live" ? 1.4 : 1);
      const rings = [0, 1, 2].map(() => {
        const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        group.add(r);
        return r;
      });
      const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#7dd3fc", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      core.position.y = 0.05;
      group.add(core);
      const beamH = mode === "live" ? 0.6 + Math.sqrt(l.count / maxLive) * 2.2 : 0.7;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.035, beamH, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      beam.position.y = beamH / 2;
      group.add(beam);
      // invisible, generous hit target
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, beamH, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = beamH / 2;
      hit.userData = { kind: "live", key: l.city };
      group.add(hit);
      liveGroup.add(group);
      s.beacons.push({ group, rings, core, hit, prov: l.prov || null, size, phase: (i * 0.31) % 1 });
    });
  }, [ready, live, mode]);

  /* label anchors follow `labels` prop + province names */
  useEffect(() => {
    const s = stateRef.current;
    if (!s || !ready) return;
    const anchors = [];
    for (const l of labels || []) {
      const [x, z] = project(l.lat, l.lng);
      anchors.push({ id: `c-${l.key}`, x, z, y: l.y ?? 1.2, city: true });
    }
    for (const [id, p] of Object.entries(s.provinces)) {
      anchors.push({ id: `p-${id}`, x: p.label.x, z: p.label.z, prov: id, lift: 0.02 });
    }
    s.labelsAnchors = anchors;
  }, [ready, labels]);

  const provNames = PK_PROVINCES.map((p) => ({ id: p.id, name: p.id === "ICT" ? "" : p.name }));

  return (
    <div ref={wrapRef} className="absolute inset-0 select-none" style={{ cursor: "grab" }}>
      <div ref={labelRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {provNames.map((p) =>
          p.name ? (
            <span
              key={p.id}
              data-anchor={`p-${p.id}`}
              className="absolute left-0 top-0 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.22em] text-white/45 transition-opacity"
              style={{ textShadow: "0 1px 6px rgba(0,0,0,.8)" }}
            >
              {p.name}
            </span>
          ) : null
        )}
        {(labels || []).map((l) => (
          <span
            key={l.key}
            data-anchor={`c-${l.key}`}
            className="absolute left-0 top-0 flex flex-col items-center whitespace-nowrap transition-opacity"
          >
            <span
              className="rounded-md border border-white/15 bg-[#06141b]/75 px-1.5 py-0.5 text-[10.5px] font-semibold text-white shadow-lg backdrop-blur"
              style={l.tone ? { borderColor: l.tone } : undefined}
            >
              {l.text}
              {l.sub ? <span className="ml-1 font-normal text-white/60">{l.sub}</span> : null}
            </span>
            <span className="h-2 w-px bg-white/40" />
          </span>
        ))}
      </div>
    </div>
  );
});

export default Pakistan3DMap;
