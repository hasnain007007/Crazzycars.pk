"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { localMediaDerivative } from "@/lib/cloudinaryImage";

const MOUSE_ZOOM = 2.2;
const TAP_ZOOM = 2.5;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The big product photo: swipe to the next one, pinch or double-tap to zoom, zoom under the mouse.
 * The photo itself (`children`) is untouched and stays in the server HTML; neighbours and the large
 * zoom picture are only loaded once a shopper touches or points at the photo.
 * Videos keep their own controls: nothing here listens while one is showing.
 */
export function ProductPhotoStage({ items, index, onSelect, renderPhoto, children }) {
  const box = useRef(null);
  const track = useRef(null);
  const layer = useRef(null);
  const g = useRef({ pts: new Map(), mode: "", scale: 1, x: 0, y: 0, tap: null, timer: 0 });
  const [near, setNear] = useState(false);
  const [zoom, setZoom] = useState(""); // "" | "mouse" | "touch"
  const isPhoto = items[index]?.type === "image";
  const big = isPhoto ? localMediaDerivative(items[index].url, "1200") : "";

  const size = () => box.current.getBoundingClientRect();

  function place(scale, x, y) {
    const r = size();
    const s = g.current;
    s.scale = scale;
    s.x = clamp(x, r.width * (1 - scale), 0);
    s.y = clamp(y, r.height * (1 - scale), 0);
    if (layer.current) layer.current.style.transform = `translate(${s.x}px, ${s.y}px) scale(${scale})`;
  }
  /** Zoom so that the point under the finger stays under the finger. */
  function zoomAt(scale, px, py) {
    const s = g.current;
    place(scale, px - ((px - s.x) / s.scale) * scale, py - ((py - s.y) / s.scale) * scale);
  }
  function closeZoom() {
    window.clearTimeout(g.current.timer);
    Object.assign(g.current, { scale: 1, x: 0, y: 0, mode: "" });
    setZoom("");
  }

  // Another photo: start unzoomed, and keep its small picture visible in the row.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    Object.assign(g.current, { scale: 1, x: 0, y: 0 });
    const thumb = box.current?.parentElement?.parentElement?.querySelectorAll(".product-thumb-btn")[index];
    const rail = thumb?.parentElement;
    if (rail) rail.scrollTo({ left: thumb.offsetLeft - rail.clientWidth / 2 + 28, behavior: still() ? "auto" : "smooth" });
  }, [index]);

  // A tap on a small photo: keep a copy of the photo being left, so both can slide across together.
  const left = useRef(null);
  useEffect(() => {
    const root = box.current?.parentElement?.parentElement;
    const onClick = (e) => {
      if (!e.target.closest?.(".product-thumb-btn") || still()) return;
      const now = track.current?.querySelector(":scope > .pg__now");
      left.current = now?.querySelector("img") && !now.querySelector("video,iframe") ? { ghost: now.cloneNode(true), index } : null;
    };
    root?.addEventListener("click", onClick, true);
    return () => root?.removeEventListener("click", onClick, true);
  }, [index]);
  useLayoutEffect(() => {
    const was = left.current;
    left.current = null;
    const el = track.current;
    if (!was || was.index === index || !el) return undefined;
    const { ghost } = was;
    ghost.className = "pg__side pg__side--ghost";
    box.current.append(ghost);
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      const dir = index > was.index ? 1 : -1;
      const time = { duration: 260, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" };
      el.animate([{ translate: `${dir * 100}% 0` }, { translate: "0 0" }], time);
      const bye = ghost.animate([{ translate: "0 0" }, { translate: `${-dir * 100}% 0` }], { ...time, fill: "forwards" });
      bye.onfinish = () => ghost.remove();
      window.setTimeout(() => ghost.remove(), 900);
    };
    // Start once the new photo is ready to be drawn; never make a slow phone wait long for it.
    const img = el.querySelector(":scope > .pg__now img");
    if (img?.decode) img.decode().then(go, go);
    else go();
    const timer = window.setTimeout(go, 450);
    return () => {
      window.clearTimeout(timer);
      done = true;
      ghost.remove();
    };
  }, [index]);

  function slide(to, dx) {
    const el = track.current;
    const w = size().width;
    const from = { translate: `${dx}px 0` };
    if (to < 0) {
      el.style.translate = "";
      if (!still()) el.animate([from, { translate: "0 0" }], { duration: 240, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" });
      return;
    }
    const dir = to > index ? -1 : 1;
    const done = () => {
      // The neighbour stays on top until the real photo under it is drawn, so nothing flashes.
      const side = el.querySelector(dir < 0 ? ".pg__side--next" : ".pg__side--prev");
      const ghost = side?.cloneNode(true);
      if (ghost) {
        ghost.className = "pg__side pg__side--ghost";
        box.current.append(ghost);
      }
      el.style.translate = "";
      setZoom("");
      onSelect(to);
      const drop = () => ghost?.remove();
      window.setTimeout(() => {
        const img = el.querySelector(":scope > .pg__now img");
        if (img?.decode) img.decode().then(drop, drop);
        else drop();
      }, 60);
      window.setTimeout(drop, 900);
    };
    if (still()) done();
    else el.animate([from, { translate: `${dir * w}px 0` }], { duration: 220, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" }).onfinish = done;
  }

  function onPointerDown(e) {
    if (!isPhoto || e.pointerType === "mouse" || e.target.closest("button")) return;
    const s = g.current;
    setNear(true);
    s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.pts.size === 2) {
      const [a, b] = [...s.pts.values()];
      s.mode = "pinch";
      s.d0 = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      s.s0 = s.scale;
      track.current.style.translate = "";
      setZoom("touch");
    } else if (s.pts.size === 1) {
      Object.assign(s, { mode: s.scale > 1 ? "pan" : "maybe", sx: e.clientX, sy: e.clientY, ox: s.x, oy: s.y, t0: e.timeStamp, dx: 0 });
    }
  }

  function onPointerMove(e) {
    const s = g.current;
    if (e.pointerType === "mouse") {
      if (!isPhoto || !big || e.target.closest("button")) return;
      const r = size();
      const at = () => place(MOUSE_ZOOM, -(s.mx / r.width) * r.width * (MOUSE_ZOOM - 1), -(s.my / r.height) * r.height * (MOUSE_ZOOM - 1));
      s.mx = e.clientX - r.left;
      s.my = e.clientY - r.top;
      if (zoom === "mouse") at();
      else if (!s.timer) {
        // Passing over the photo on the way somewhere else does not zoom (or download) anything.
        s.timer = window.setTimeout(() => {
          s.timer = 0;
          at();
          setZoom("mouse");
        }, 160);
      }
      return;
    }
    const p = s.pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const r = size();
    if (s.mode === "pinch" && s.pts.size >= 2) {
      const [a, b] = [...s.pts.values()];
      zoomAt(clamp((s.s0 * Math.hypot(a.x - b.x, a.y - b.y)) / s.d0, 1, 4), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    const dx = e.clientX - s.sx;
    const dy = e.clientY - s.sy;
    if (s.mode === "pan") place(s.scale, s.ox + dx, s.oy + dy);
    if (s.mode === "maybe" && items.length > 1 && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      s.mode = "swipe";
      try {
        box.current.setPointerCapture(e.pointerId);
      } catch {
        /* the finger is already gone: the swipe just ends */
      }
    }
    if (s.mode === "swipe") {
      const wall = (dx > 0 && index === 0) || (dx < 0 && index === items.length - 1);
      s.dx = wall ? dx * 0.25 : dx;
      track.current.style.translate = `${s.dx}px 0`;
    }
  }

  function onPointerEnd(e) {
    const s = g.current;
    if (e.pointerType === "mouse" || !s.pts.delete(e.pointerId)) return;
    const { mode } = s;
    if (mode === "pinch") {
      if (s.scale < 1.15) return closeZoom();
      const left = [...s.pts.values()][0];
      if (left) Object.assign(s, { mode: "pan", sx: left.x, sy: left.y, ox: s.x, oy: s.y });
      return undefined;
    }
    s.mode = "";
    if (mode === "swipe") {
      const speed = Math.abs(s.dx) / Math.max(1, e.timeStamp - s.t0);
      const far = Math.abs(s.dx) > size().width * 0.22 || (speed > 0.4 && Math.abs(s.dx) > 24);
      const to = index + (s.dx < 0 ? 1 : -1);
      slide(e.type === "pointerup" && far && to >= 0 && to < items.length ? to : -1, s.dx);
      return undefined;
    }
    if (e.type !== "pointerup" || Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > 10) {
      s.tap = null;
      return undefined;
    }
    // A second tap close to the first one, soon after it.
    const twice = s.tap && e.timeStamp - s.tap.t < 320 && Math.hypot(e.clientX - s.tap.x, e.clientY - s.tap.y) < 30;
    s.tap = twice ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY };
    if (!twice) return undefined;
    if (s.scale > 1) return closeZoom();
    const r = size();
    zoomAt(TAP_ZOOM, e.clientX - r.left, e.clientY - r.top);
    setZoom("touch");
    return undefined;
  }

  // The zoom layer is drawn after the gesture that opened it: put it where the gesture already is.
  useEffect(() => {
    const s = g.current;
    if (zoom && layer.current) layer.current.style.transform = `translate(${s.x}px, ${s.y}px) scale(${s.scale})`;
  }, [zoom]);

  const side = (i, where) =>
    near && items[i] ? (
      <div className={`pg__side pg__side--${where}`} aria-hidden>
        {renderPhoto(items[i].type === "image" ? items[i] : { ...items[i], url: items[i].thumbnail, srcSet: "" })}
      </div>
    ) : null;

  return (
    <div
      ref={box}
      className="pg"
      data-photo={isPhoto ? "" : undefined}
      data-zoom={zoom || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerLeave={(e) => e.pointerType === "mouse" && (zoom === "mouse" || g.current.timer) && ((g.current.timer = window.clearTimeout(g.current.timer) || 0), closeZoom())}
    >
      <div ref={track} className="pg__track">
        <div className="pg__now">{children}</div>
        {side(index - 1, "prev")}
        {side(index + 1, "next")}
      </div>
      {zoom && big ? (
        <div ref={layer} className="pg__zoom" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={big} alt="" draggable={false} onError={(e) => e.currentTarget.remove()} />
        </div>
      ) : null}
      {items.length > 1 && zoom !== "touch" ? (
        <span className="pg__count" aria-hidden>
          {index + 1} / {items.length}
        </span>
      ) : null}
      {zoom === "touch" ? (
        <button type="button" className="pg__close" aria-label="Close zoom" onClick={closeZoom}>
          ✕
        </button>
      ) : null}
    </div>
  );
}
