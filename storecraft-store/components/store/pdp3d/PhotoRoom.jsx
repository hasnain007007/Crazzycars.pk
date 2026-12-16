"use client";

import { useEffect, useRef, useState } from "react";
import { WatermarkedImage } from "@/components/store/WatermarkedImage";

const ZOOM = 2.4;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/**
 * Full screen photos, standing in an arc on a dark studio floor. Swipe or use the arrow keys to walk along
 * them; tap the front photo to zoom in, then drag to look around. One photo on its own turns as you drag it.
 * A native <dialog>: Escape closes it and keyboard focus stays inside.
 */
export default function PhotoRoom({ photos, start = 0, title, watermark = null, onClose }) {
  const n = photos.length;
  const dlg = useRef(null);
  const stage = useRef(null);
  const cards = useRef([]);
  const s = useRef({ pos: start, goal: start, spread: 0, tilt: 0, tiltGoal: 0, zoom: 1, zoomGoal: 1, px: 0, py: 0, pxg: 0, pyg: 0, raf: 0, last: 0 });
  const [front, setFront] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const frontRef = useRef(start);
  const nudge = useRef(() => {});

  useEffect(() => {
    const d = dlg.current;
    const st = s.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!d.open) d.showModal();
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    if (calm) st.spread = 1;

    const draw = () => {
      const w = cards.current[0]?.offsetWidth || 300;
      cards.current.forEach((el, i) => {
        if (!el) return;
        const off = i - st.pos;
        const a = Math.abs(off);
        const near = clamp(off, -1, 1);
        const x = (near * 0.74 + (off - near) * 0.42) * w * st.spread;
        const z = -Math.min(a, 1) * w * 0.55 - Math.max(0, a - 1) * w * 0.24 - (1 - st.spread) * 260;
        const ry = -near * 52 * st.spread + (a < 0.5 ? st.tilt : 0);
        const zoom = a < 0.5 ? st.zoom : 1;
        el.style.transform = `translate3d(${(x + (a < 0.5 ? st.px : 0)).toFixed(1)}px, ${(a < 0.5 ? st.py : 0).toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${zoom.toFixed(3)})`;
        el.style.zIndex = String(100 - Math.round(a * 10));
        el.style.opacity = String(clamp(3.6 - a, 0, 1) * clamp(1 - (st.zoom - 1) * (a < 0.5 ? 0 : 0.9), 0, 1));
        el.style.visibility = a > 3.6 ? "hidden" : "visible";
        el.style.setProperty("--dim", String(clamp(a * 0.45, 0, 0.6)));
      });
    };
    const tick = (now) => {
      st.raf = 0;
      const dt = Math.min(0.05, st.last ? (now - st.last) / 1000 : 0.016);
      st.last = now;
      let busy = false;
      for (const [k, g, speed] of [["pos", "goal", 9], ["tilt", "tiltGoal", 8], ["zoom", "zoomGoal", 11], ["px", "pxg", 14], ["py", "pyg", 14]]) {
        const gap = st[g] - st[k];
        if (Math.abs(gap) > 0.0005) {
          st[k] += calm ? gap : gap * (1 - Math.exp(-speed * dt));
          busy = true;
        } else st[k] = st[g];
      }
      if (st.spread < 1) {
        st.spread = Math.min(1, st.spread + (1 - st.spread) * (1 - Math.exp(-5 * dt)) + 0.002);
        busy = true;
      }
      draw();
      const f = clamp(Math.round(st.pos), 0, n - 1);
      if (f !== frontRef.current) {
        frontRef.current = f;
        setFront(f);
      }
      if (busy) st.raf = requestAnimationFrame(tick);
      else st.last = 0;
    };
    const wake = () => {
      if (!st.raf) st.raf = requestAnimationFrame(tick);
    };
    nudge.current = wake;
    draw();
    wake();
    window.addEventListener("resize", draw);
    return () => {
      cancelAnimationFrame(st.raf);
      st.raf = 0;
      window.removeEventListener("resize", draw);
      root.style.overflow = was;
      if (d.open) d.close();
    };
  }, [n]);

  const unzoom = () => {
    Object.assign(s.current, { zoomGoal: 1, pxg: 0, pyg: 0 });
    setZoomed(false);
    nudge.current();
  };
  const goTo = (i) => {
    unzoom();
    s.current.goal = clamp(i, 0, n - 1);
    nudge.current();
  };

  // One finger / mouse drag
  const drag = useRef(null);
  const down = (e) => {
    if (e.target.closest("button") || (e.pointerType === "mouse" && e.button !== 0)) return;
    const st = s.current;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, pos: st.goal, px: st.pxg, py: st.pyg, t: e.timeStamp, far: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const st = s.current;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.far = Math.max(d.far, Math.hypot(dx, dy));
    const w = cards.current[0]?.offsetWidth || 300;
    if (st.zoomGoal > 1) {
      const lim = (w * (ZOOM - 1)) / 2;
      st.pxg = clamp(d.px + dx, -lim, lim);
      st.pyg = clamp(d.py + dy, -lim, lim);
    } else if (n === 1) st.tiltGoal = clamp(dx * 0.28, -48, 48);
    else {
      const raw = d.pos - dx / (w * 0.74);
      // A little give at both ends.
      st.goal = raw < 0 ? raw * 0.25 : raw > n - 1 ? n - 1 + (raw - n + 1) * 0.25 : raw;
      st.pos = st.goal;
    }
    nudge.current();
  };
  const up = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    const st = s.current;
    if (d.far < 8 && e.type === "pointerup") {
      tap(e);
      return;
    }
    if (st.zoomGoal > 1) return;
    st.tiltGoal = 0;
    if (n > 1) {
      const speed = (d.x - e.clientX) / Math.max(1, e.timeStamp - d.t); // px per ms
      const flick = Math.abs(speed) > 0.45 ? Math.sign(speed) : 0;
      st.goal = clamp(flick ? Math.round(d.pos) + flick : Math.round(st.goal), 0, n - 1);
    }
    nudge.current();
  };
  const tap = (e) => {
    const st = s.current;
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-card]");
    if (!hit) {
      if (st.zoomGoal > 1) unzoom();
      else onClose(frontRef.current);
      return;
    }
    const i = Number(hit.dataset.card);
    if (i !== Math.round(st.goal)) {
      goTo(i);
      return;
    }
    if (st.zoomGoal > 1) {
      unzoom();
      return;
    }
    // Zoom towards the spot that was tapped.
    const r = hit.getBoundingClientRect();
    st.zoomGoal = ZOOM;
    st.pxg = (r.left + r.width / 2 - e.clientX) * (ZOOM - 1);
    st.pyg = (r.top + r.height / 2 - e.clientY) * (ZOOM - 1);
    setZoomed(true);
    nudge.current();
  };

  return (
    <dialog
      ref={dlg}
      className="proom"
      aria-label={title ? `Photos: ${title}` : "Product photos"}
      onCancel={(e) => {
        e.preventDefault();
        onClose(frontRef.current);
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") goTo(Math.round(s.current.goal) + 1);
        if (e.key === "ArrowLeft") goTo(Math.round(s.current.goal) - 1);
      }}
    >
      <div
        ref={stage}
        className="proom__stage"
        data-zoomed={zoomed ? "1" : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDragStart={(e) => e.preventDefault()}
      >
        {photos.map((p, i) => (
          <div
            key={`${p.url}-${i}`}
            ref={(el) => {
              cards.current[i] = el;
            }}
            data-card={i}
            className="proom__card"
            aria-hidden={i === front ? undefined : true}
          >
            <WatermarkedImage
              src={p.url}
              alt={p.altText || title || ""}
              watermark={watermark}
              width={800}
              crop="limit"
              widths={[800, 1200]}
              srcSet={p.srcSet || undefined}
              responsive
              sizes={zoomed ? "1200px" : "(max-width: 767px) 300px, 620px"}
              allowMasterFallback
              loading={Math.abs(i - start) < 3 ? "eager" : "lazy"}
              imgStyle={{ width: "100%", height: "100%", objectFit: "contain", background: "#fff" }}
            />
          </div>
        ))}
      </div>
      <div className="proom__top">
        <p className="proom__title">{title}</p>
        <button type="button" className="proom__x" autoFocus onClick={() => onClose(frontRef.current)} aria-label="Close photos">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="proom__foot">
        {n > 1 ? (
          <button type="button" className="proom__nav" onClick={() => goTo(front - 1)} disabled={front === 0} aria-label="Previous photo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
          </button>
        ) : null}
        <p className="proom__hint" aria-live="polite">
          {n > 1 ? `${front + 1} / ${n} · ` : ""}
          {zoomed ? "Drag to look around" : "Tap the photo to zoom"}
        </p>
        {n > 1 ? (
          <button type="button" className="proom__nav" onClick={() => goTo(front + 1)} disabled={front === n - 1} aria-label="Next photo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="m9 5 7 7-7 7" /></svg>
          </button>
        ) : null}
      </div>
    </dialog>
  );
}
