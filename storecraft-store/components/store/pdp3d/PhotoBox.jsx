"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

const PhotoRoom = dynamic(() => import("./PhotoRoom"), { ssr: false });
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const TURN_MS = 620;
const easeOut = (x) => 1 - (1 - x) ** 3;
const wrap = (i, n) => ((i % n) + n) % n;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Product photos on a turning box. The server sends only the chosen photo (as before), so the page is
 * just as quick; the photos next to it are added once the page is idle. Swipe, arrows, keys or the small
 * photos below turn the box a quarter. At rest the photo is perfectly flat and sharp.
 *
 * render(item, index, isCurrent) draws one side: a photo or a video player.
 */
export default function PhotoBox({ items, index, onIndex, render, title, watermark, className, style, empty }) {
  const n = items.length;
  const box = useRef(null);
  const sides = useRef(new Map());
  const turn = useRef({ from: index, to: index, dir: 1, p: 1, raf: 0 });
  const swipe = useRef(null);
  const moved = useRef(false);
  const asked = useRef(null); // { dir, p } chosen by a swipe or an arrow, used by the next turn
  const [warm, setWarm] = useState(false);
  const [leaving, setLeaving] = useState(null);
  const [room, setRoom] = useState(false);
  const safe = n ? Math.min(index, n - 1) : 0;
  const isPhoto = items[safe]?.type === "image";

  // The next and previous photos load after the page itself is done.
  useEffect(() => {
    if (n < 2 || document.documentElement.getAttribute("data-lite") === "1" || navigator.connection?.saveData) return undefined;
    let t = 0;
    const later = () => {
      t = window.setTimeout(() => setWarm(true), 1800);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("load", later);
    };
  }, [n]);

  /** Put every side where it belongs. p: 0 = still on `from`, 1 = arrived at `to`. */
  const paint = useCallback(() => {
    const { from, to, dir, p } = turn.current;
    const half = (box.current?.clientWidth || 0) / 2;
    const flat = p >= 1 || from === to;
    for (const [i, el] of sides.current) {
      if (!el) continue;
      let angle = null;
      if (flat) angle = i === to ? 0 : null;
      else if (i === from) angle = -dir * 90 * p;
      else if (i === to) angle = dir * 90 * (1 - p);
      el.style.visibility = angle === null ? "hidden" : "visible";
      el.style.transform = angle ? `translateZ(${-half}px) rotateY(${angle}deg) translateZ(${half}px)` : "none";
      el.style.setProperty("--shade", angle ? (Math.abs(angle) / 150).toFixed(3) : "0");
    }
  }, []);

  const run = useCallback(
    (target, after) => {
      const t = turn.current;
      cancelAnimationFrame(t.raf);
      const start = t.p;
      const ms = Math.max(160, TURN_MS * Math.abs(target - start));
      let t0 = 0;
      const tick = (now) => {
        t0 ||= now;
        const k = Math.min(1, (now - t0) / ms);
        t.p = start + (target - start) * easeOut(k);
        paint();
        if (k < 1) t.raf = requestAnimationFrame(tick);
        else after?.();
      };
      t.raf = requestAnimationFrame(tick);
    },
    [paint]
  );

  // The chosen photo changed (small photos, arrows, swipe, or a colour option with its own photo).
  useIsoLayoutEffect(() => {
    const t = turn.current;
    if (safe === t.to) {
      paint();
      return;
    }
    const from = t.to;
    const wish = asked.current;
    asked.current = null;
    cancelAnimationFrame(t.raf);
    Object.assign(t, { from, to: safe, dir: wish?.dir ?? (safe > from ? 1 : -1), p: wish?.p ?? 0 });
    if (calm() || !sides.current.get(from)) {
      t.p = 1;
      paint();
      return;
    }
    setLeaving(from);
    paint();
    run(1, () => setLeaving(null));
  }, [safe, paint, run]);
  // Sides added later (next/previous photo, the one just left) start in the right place.
  useIsoLayoutEffect(paint, [warm, leaving, paint]);
  useEffect(() => {
    const t = turn.current;
    return () => cancelAnimationFrame(t.raf);
  }, []);

  const go = useCallback(
    (dir) => {
      if (n < 2) return;
      asked.current = { dir, p: 0 };
      onIndex(wrap(safe + dir, n));
    },
    [n, safe, onIndex]
  );

  // Swipe sideways. Up and down still scrolls the page (touch-action: pan-y); video players are left alone.
  const down = (e) => {
    moved.current = false;
    if (n < 2 || !isPhoto || e.target.closest("button, a") || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (turn.current.p < 1) return;
    swipe.current = { id: e.pointerId, x: e.clientX, t: e.timeStamp, dir: 0 };
    setWarm(true);
  };
  const move = (e) => {
    const s = swipe.current;
    if (!s) {
      lean(e);
      return;
    }
    if (e.pointerId !== s.id) return;
    const dx = e.clientX - s.x;
    if (!s.dir && Math.abs(dx) < 8) return;
    if (!s.dir) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
      level();
    }
    moved.current = true;
    const dir = dx < 0 ? 1 : -1;
    s.dir = dir;
    const t = turn.current;
    Object.assign(t, { from: safe, to: wrap(safe + dir, n), dir, p: Math.min(0.98, Math.abs(dx) / (box.current?.clientWidth || 400)) });
    paint();
  };
  const up = (e) => {
    const s = swipe.current;
    if (!s || e.pointerId !== s.id) return;
    swipe.current = null;
    if (!s.dir) return;
    const t = turn.current;
    const speed = t.p / Math.max(1, e.timeStamp - s.t); // share of the box per ms
    const settleBack = () => {
      Object.assign(t, { from: safe, to: safe, p: 1 });
      paint();
    };
    if (e.type !== "pointercancel" && (t.p > 0.3 || (t.p > 0.06 && speed > 0.0009))) {
      const { to, dir, p } = t;
      asked.current = { dir, p };
      t.to = safe; // the turn continues from here once the new index arrives
      onIndex(to);
    } else if (calm()) settleBack();
    else run(0, settleBack);
  };

  // Mouse: the photo leans a little towards the pointer.
  const lean = (e) => {
    const el = box.current;
    if (!el || e.pointerType !== "mouse" || !isPhoto || turn.current.p < 1 || calm()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(0)}%`);
    el.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(0)}%`);
    el.dataset.lean = "1";
  };
  const level = () => {
    const el = box.current;
    if (!el) return;
    delete el.dataset.lean;
    el.style.removeProperty("--rx");
    el.style.removeProperty("--ry");
  };

  if (!n) {
    return (
      <div data-pdp-gallery className={className} style={style}>
        {empty}
      </div>
    );
  }

  const shown = new Set([safe]);
  if (leaving !== null && leaving < n) shown.add(leaving);
  if (warm && n > 1) {
    shown.add(wrap(safe + 1, n));
    shown.add(wrap(safe - 1, n));
  }
  const photos = items.filter((x) => x.type === "image");

  return (
    <div
      ref={box}
      data-pdp-gallery
      className={`${className} pbox`}
      style={style}
      data-photo={isPhoto ? "1" : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={level}
      onDragStart={(e) => e.preventDefault()}
      onClick={(e) => {
        if (!isPhoto || moved.current || e.target.closest("button, a")) return;
        setRoom(true);
      }}
    >
      <div className="pbox__turn">
        {[...shown].sort((a, b) => a - b).map((i) => (
          <div
            key={i}
            ref={(el) => {
              if (el) sides.current.set(i, el);
              else sides.current.delete(i);
            }}
            className="pbox__side"
            data-current={i === safe ? "1" : undefined}
            aria-hidden={i === safe ? undefined : true}
            inert={i !== safe}
            style={i === safe ? undefined : { visibility: "hidden" }}
          >
            {render(items[i], i, i === safe)}
          </div>
        ))}
      </div>
      {n > 1 ? (
        <>
          <button type="button" className="pbox__arrow pbox__arrow--prev" onClick={() => go(-1)} aria-label="Previous photo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
          </button>
          <button type="button" className="pbox__arrow pbox__arrow--next" onClick={() => go(1)} aria-label="Next photo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="m9 5 7 7-7 7" /></svg>
          </button>
          <span className="pbox__count" aria-live="polite">
            {safe + 1} / {n}
          </span>
        </>
      ) : null}
      {isPhoto ? (
        <button type="button" className="pbox__open" onClick={() => setRoom(true)} aria-label="Open photos full screen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
          <span>Full view</span>
        </button>
      ) : null}
      {room ? (
        <PhotoRoom
          photos={photos}
          start={Math.max(0, photos.indexOf(items[safe]))}
          title={title}
          watermark={watermark}
          onClose={(last) => {
            setRoom(false);
            const back = items.indexOf(photos[last]);
            if (back >= 0 && back !== safe) onIndex(back);
          }}
        />
      ) : null}
    </div>
  );
}
