"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CAR_GLOWS, CAR_PAINTS, CAR_PARTS } from "@/lib/car3d/parts";
import { useShowcar } from "@/components/store/car3d/useShowcar";

/** Desktop: the car sits right of the text. Measured in stage heights so it always matches the still picture. */
const heroShift = (w, h) => (w >= 1024 ? (0.37 * h) / w : 0.035);

function Swatches({ label, list, value, onPick }) {
  return (
    <div className="h3d-swatches" role="group" aria-label={label}>
      <span className="h3d-swatches__label">{label}</span>
      {list.map((c) => (
        <button
          key={c.id}
          type="button"
          className="h3d-swatch"
          aria-label={`${label}: ${c.label}`}
          aria-pressed={value === c.id}
          onClick={() => onPick(c.id)}
        >
          <span style={{ background: c.hex }} />
        </button>
      ))}
    </div>
  );
}

/**
 * The live 3D car on the homepage banner. Server HTML is a still picture plus normal links to each
 * category, so it works (and Google reads it) with no JavaScript at all; the car takes over when ready.
 */
export default function HeroStage() {
  const dots = useRef({});
  const [part, setPart] = useState(null);
  const [paint, setPaint] = useState(CAR_PAINTS[0].id);
  const [glow, setGlow] = useState(CAR_GLOWS[0].id);
  const [hint, setHint] = useState(true);

  const onFrame = useCallback((api) => {
    for (const p of CAR_PARTS) {
      const el = dots.current[p.id];
      if (!el) continue;
      const s = api.project(p.id);
      const on = s.visible && !api.focused;
      el.style.transform = `translate3d(${(s.x * api.canvas.clientWidth).toFixed(1)}px, ${(s.y * api.canvas.clientHeight).toFixed(1)}px, 0)`;
      if (el.dataset.on !== (on ? "1" : "0")) {
        el.dataset.on = on ? "1" : "0";
        el.tabIndex = on ? 0 : -1;
      }
    }
  }, []);
  // "Gaari wohi, andaz naya": the plain car arrives, then the parts bolt on.
  const onReady = useCallback((api) => {
    window.setTimeout(() => api.fit(["splitter"]), 900);
    window.setTimeout(() => api.fit(["spoiler"]), 1500);
  }, []);
  const { canvasRef, stageRef, apiRef, status } = useShowcar({ start: "auto", shift: heroShift, onFrame, onReady });
  const ready = status === "ready";

  // Scrolling past the banner slowly walks the camera round the car.
  useEffect(() => {
    if (!ready) return undefined;
    const onScroll = () => {
      const r = stageRef.current?.getBoundingClientRect();
      if (r) apiRef.current?.setScroll(-r.top / Math.max(1, r.height));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [ready, apiRef, stageRef]);

  const pick = (id) => {
    const next = part === id ? null : id;
    setPart(next);
    setHint(false);
    apiRef.current?.focus(next);
  };
  const current = CAR_PARTS.find((p) => p.id === part);

  return (
    <div className="h3d" data-status={status} data-focus={part || undefined}>
      <div ref={stageRef} className="h3d__stage" onPointerDown={() => setHint(false)}>
        <picture>
          <source media="(min-width: 1024px)" srcSet="/hero/civic-x-wide.webp" />
          <img
            src="/hero/civic-x-phone.webp"
            alt="White Civic X with LED underglow and CRAZZYCARS number plate in a dark studio"
            width={1040}
            height={720}
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className="h3d__still"
            draggable={false}
          />
        </picture>
        <canvas ref={canvasRef} className="h3d__canvas" aria-hidden />
        {ready
          ? CAR_PARTS.map((p) => (
              <button
                key={p.id}
                ref={(el) => {
                  dots.current[p.id] = el;
                }}
                type="button"
                data-on="0"
                tabIndex={-1}
                className="h3d-dot"
                onClick={() => pick(p.id)}
                aria-label={`Look at: ${p.label}`}
              >
                <i aria-hidden />
                <span aria-hidden>{p.label}</span>
              </button>
            ))
          : null}
        {ready && hint ? <p className="h3d__hint">Drag to turn the car</p> : null}
        <Link href="/cars/honda-civic-x-2016-2021" prefetch={false} className="h3d__model">
          Honda Civic X <span>See its parts →</span>
        </Link>
        {current ? (
          <div className="h3d-card" role="status">
            <a href={current.href} className="h3d-card__go">
              {current.shop} <span aria-hidden>→</span>
            </a>
            <button type="button" className="h3d-card__x" onClick={() => pick(current.id)} aria-label="Back to the whole car">
              ×
            </button>
          </div>
        ) : null}
      </div>

      <div className="h3d__bar">
        <nav className="h3d-parts scrollbar-hidden" aria-label="Shop by part">
          {CAR_PARTS.map((p) => (
            <a
              key={p.id}
              href={p.href}
              className="h3d-part"
              aria-current={part === p.id ? "true" : undefined}
              onClick={(e) => {
                // Live car: first tap shows the part on the car. Otherwise it is a normal link.
                if (!ready || e.metaKey || e.ctrlKey) return;
                e.preventDefault();
                e.stopPropagation();
                pick(p.id);
              }}
            >
              {p.label}
            </a>
          ))}
        </nav>
        <div className="h3d__paints" aria-hidden={!ready}>
          <Swatches label="Paint" list={CAR_PAINTS} value={paint} onPick={(id) => { setPaint(id); apiRef.current?.setPaint(id); }} />
          <Swatches label="LED" list={CAR_GLOWS} value={glow} onPick={(id) => { setGlow(id); apiRef.current?.setGlow(id); }} />
        </div>
      </div>
    </div>
  );
}
