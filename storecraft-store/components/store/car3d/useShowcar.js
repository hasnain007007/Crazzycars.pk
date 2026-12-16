"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const OFF_KEY = "cc-3d-off";

/** Can this device show the live car? Slow data, Data Saver and old phones keep the still picture. */
export function canShow3D() {
  try {
    if (document.documentElement.getAttribute("data-lite") === "1") return false;
    if (navigator.connection?.saveData) return false;
    if (sessionStorage.getItem(OFF_KEY)) return false;
    if (!window.WebGL2RenderingContext) return false;
    return true;
  } catch {
    return false;
  }
}

/** Desktop only: call load() once the car scrolls into view and the page itself has finished loading. */
export function useLoadWhenSeen(stageRef, load) {
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !window.matchMedia("(hover: hover) and (min-width: 1024px)").matches) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || document.readyState !== "complete") return;
        io.disconnect();
        load();
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    // Already on screen while the page was still loading: look again once it has.
    const again = () => {
      io.unobserve(el);
      io.observe(el);
    };
    window.addEventListener("load", again, { once: true });
    return () => {
      io.disconnect();
      window.removeEventListener("load", again);
    };
  }, [stageRef, load]);
}

/**
 * Runs the 3D car inside a <canvas>. The page always starts with a still picture; the car replaces it
 * when it is fully ready, and the picture comes back if anything goes wrong. Nothing here can break the page.
 *
 * start: "auto"  → after the page has finished loading (phones: on first touch or a few seconds later)
 *        "tap"   → only when load() is called
 */
export function useShowcar({ start = "auto", shift, shiftY, onFrame, onReady, quality, homeZoom } = {}) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const apiRef = useRef(null);
  const visibleRef = useRef(false);
  const [status, setStatus] = useState("idle"); // idle | loading | ready | off
  const [wanted, setWanted] = useState(false);
  const cb = useRef({ onFrame, onReady, shift, shiftY, quality, homeZoom });
  useEffect(() => {
    cb.current = { onFrame, onReady, shift, shiftY, quality, homeZoom };
  });

  const load = useCallback(() => {
    if (!canShow3D()) {
      setStatus("off");
      return false;
    }
    setWanted(true);
    return true;
  }, []);

  // When to begin
  useEffect(() => {
    if (start !== "auto") return undefined;
    let done = false;
    let timer = 0;
    const touch = window.matchMedia("(hover: none)").matches;
    const go = () => {
      if (done) return;
      done = true;
      off();
      load();
    };
    const idle = (ms) => {
      timer = window.setTimeout(() => (window.requestIdleCallback || ((f) => setTimeout(f, 50)))(go, { timeout: 2000 }), ms);
    };
    const afterLoad = () => idle(touch ? 3200 : 350);
    const firstTouch = () => {
      if (document.readyState === "complete") go();
    };
    const off = () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", afterLoad);
      for (const e of ["pointerdown", "scroll", "touchstart"]) window.removeEventListener(e, firstTouch);
    };
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
    if (touch) for (const e of ["pointerdown", "scroll", "touchstart"]) window.addEventListener(e, firstTouch, { passive: true });
    return off;
  }, [start, load]);

  // Build, run only while on screen, tear down
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!wanted || !canvas || !stage) return undefined;
    let dead = false;
    let api = null;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const giveUp = () => {
      if (dead) return;
      dead = true;
      apiRef.current = null;
      api?.dispose();
      setStatus("off");
    };
    const run = () => {
      if (!api) return;
      if (visibleRef.current && !document.hidden) api.start();
      else api.stop();
    };
    const io = new IntersectionObserver(
      ([e]) => {
        visibleRef.current = e.isIntersecting;
        run();
      },
      { rootMargin: "60px" }
    );
    io.observe(stage);
    const ro = new ResizeObserver(() => api?.resize());
    ro.observe(stage);
    document.addEventListener("visibilitychange", run);
    const lost = (e) => {
      e.preventDefault();
      giveUp();
    };
    canvas.addEventListener("webglcontextlost", lost);

    (async () => {
      setStatus("loading");
      try {
        const { createShowcar } = await import("@/lib/car3d/showcar");
        if (dead) return;
        // Weaker phones skip the floor reflection (it draws the car twice).
        const weak = (navigator.deviceMemory || 8) < 4 || (navigator.hardwareConcurrency || 8) <= 4;
        const made = await createShowcar(canvas, {
          quality: cb.current.quality || (weak ? "normal" : "high"),
          still,
          homeZoom: cb.current.homeZoom,
          shift: cb.current.shift,
          shiftY: cb.current.shiftY,
          onFrame: (a) => cb.current.onFrame?.(a),
          onSlow: () => {
            try {
              sessionStorage.setItem(OFF_KEY, "1");
            } catch {
              /* private mode */
            }
            giveUp();
          },
        });
        if (dead) {
          made.dispose();
          return;
        }
        api = made;
        apiRef.current = made;
        cb.current.onReady?.(made);
        setStatus("ready");
        run();
      } catch {
        giveUp(); // no WebGL, blocked download, …: the still picture simply stays
      }
    })();

    return () => {
      dead = true;
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", run);
      canvas.removeEventListener("webglcontextlost", lost);
      apiRef.current = null;
      api?.dispose();
    };
  }, [wanted]);

  // Sideways drag turns the car; up/down on a phone still scrolls the page (touch-action: pan-y).
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || status !== "ready") return undefined;
    let p = null;
    const down = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      p = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
      apiRef.current?.dragStart();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* already gone */
      }
      el.dataset.drag = "1";
    };
    const move = (e) => {
      if (!p || e.pointerId !== p.id) return;
      const t = performance.now();
      apiRef.current?.drag(e.clientX - p.x, e.pointerType === "mouse" ? e.clientY - p.y : 0, (t - p.t) / 1000);
      p = { ...p, x: e.clientX, y: e.clientY, t };
    };
    const up = (e) => {
      if (!p || e.pointerId !== p.id) return;
      p = null;
      delete el.dataset.drag;
      apiRef.current?.dragEnd();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [status]);

  return { canvasRef, stageRef, apiRef, status, load };
}
