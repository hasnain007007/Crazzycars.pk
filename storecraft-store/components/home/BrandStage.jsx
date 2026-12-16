"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HERO_CAR_SIZES } from "@/lib/heroSlides";

const carSrcSet = (car) => (car.small ? `${car.small} 360w, ${car.src} 960w` : `${car.src} 960w`);

/** Fetch a slide's car before it drives in, so it never pops in half loaded. */
function loadCar(slide) {
  const img = new Image();
  img.sizes = HERO_CAR_SIZES;
  img.srcset = carSrcSet(slide.car);
  return img.decode().catch(() => {});
}

const word = (slide, outline) => (
  <p className={outline ? "pst__word pst__word--line" : "pst__word"} aria-hidden>
    {slide.word.map((w, i) => (
      <span key={w} className="pst__wl">
        <span className="pst__wi" style={{ "--i": i }}>
          {w}
        </span>
      </span>
    ))}
  </p>
);

/**
 * The homepage banner: the CrazzyCars.pk brand in a few slides. Each has a huge headline,
 * a real car (silver) driving in on a red swoosh taken from the logo, and the outline of the
 * headline drawn over the car for depth. The mouse tilts the car; phones swipe.
 * Slides change by themselves (the bar under each number), pause on hover and off screen.
 * The first slide, its links and every word are in the server HTML. Styles: `.pst` in globals.css.
 */
export default function BrandStage({ slides, head, foot }) {
  const stage = useRef(null);
  const wanted = useRef(0);
  const [at, setAt] = useState(0);
  const [gone, setGone] = useState(-1);
  const [dir, setDir] = useState("next");
  const [moved, setMoved] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const [away, setAway] = useState(false);
  const [loaded, setLoaded] = useState(() => [0]);

  const go = async (next, how = "next") => {
    const n = (next + slides.length) % slides.length;
    wanted.current = n;
    if (n === at) return;
    await loadCar(slides[n]);
    if (wanted.current !== n) return;
    setLoaded((l) => (l.includes(n) ? l : [...l, n]));
    setDir(how);
    setMoved(true);
    setGone(at);
    setAt(n);
  };

  // Warm the next car while this slide is showing.
  useEffect(() => {
    const t = window.setTimeout(() => loadCar(slides[(at + 1) % slides.length]), 1500);
    return () => window.clearTimeout(t);
  }, [at, slides]);

  // The slide that left stays under the new one until the new colour has covered it.
  useEffect(() => {
    if (gone < 0) return undefined;
    const t = window.setTimeout(() => setGone(-1), 1300);
    return () => window.clearTimeout(t);
  }, [gone, at]);

  // Off screen: stop the clock.
  useEffect(() => {
    const el = stage.current;
    if (!el || !("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Mouse tilt and parallax: every layer reads --px / --py (-0.5 … 0.5).
  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let raf = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      raf = 0;
      el.style.setProperty("--px", x.toFixed(3));
      el.style.setProperty("--py", y.toFixed(3));
    };
    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      x = (e.clientX - r.left) / r.width - 0.5;
      y = (e.clientY - r.top) / r.height - 0.5;
      raf ||= requestAnimationFrame(paint);
    };
    const onLeave = () => {
      x = 0;
      y = 0;
      raf ||= requestAnimationFrame(paint);
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Swipe left / right on phones.
  const start = useRef(null);
  const onDown = (e) => {
    if (e.pointerType !== "mouse") start.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.4 * Math.abs(e.clientY - s.y)) {
      if (dx < 0) go(at + 1, "next");
      else go(at - 1, "prev");
    }
  };

  const now = slides[at];
  return (
    <div
      ref={stage}
      className="pst"
      data-tone={now.tone}
      data-dir={dir}
      data-moved={moved ? "" : undefined}
      data-stopped={stopped ? "" : undefined}
      data-held={held || away ? "" : undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={() => (start.current = null)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
      {slides.map((s, i) => {
        const state = i === at ? "active" : i === gone ? "leaving" : undefined;
        return (
          <div
            key={s.id}
            className="pst__slide"
            data-tone={s.tone}
            data-state={state}
            aria-hidden={i !== at}
            style={{ "--chars": Math.max(...s.word.map((w) => w.length)) }}
          >
            <span className="pst__paint" />
            <svg className="pst__swoosh" viewBox="0 0 1000 260" preserveAspectRatio="none" aria-hidden>
              <path d="M-20 210 C 180 120, 330 70, 520 64 C 690 58, 840 92, 1020 150" />
              <path className="pst__swoosh2" d="M60 236 C 260 170, 420 132, 600 128 C 760 124, 880 150, 1020 186" />
            </svg>
            {word(s)}
            <div className="pst__car" style={{ "--car-ar": (s.car.h / 960).toFixed(4) }}>
              {loaded.includes(i) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="pst__carimg"
                  src={s.car.small || s.car.src}
                  srcSet={carSrcSet(s.car)}
                  sizes={HERO_CAR_SIZES}
                  width={960}
                  height={s.car.h}
                  alt={i === at ? `${s.car.name}, real photo` : ""}
                  fetchPriority={i === 0 ? "high" : undefined}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                />
              ) : null}
              <span className="pst__shine" style={{ "--cutout": loaded.includes(i) ? `url(${s.car.src})` : "none" }} />
            </div>
            <div className="pst__trace">{word(s, true)}</div>
          </div>
        );
      })}

      <div className="pst__copy">
        {head}
        <div key={now.id} className="pst__text">
          <h2 className="pst__name">{now.word.join(" ")}</h2>
          <p className="pst__line">{now.line}</p>
          <p className="pst__actions">
            <Link href={now.cta.href} prefetch={false} className="pst__cta">
              {now.cta.label} <span aria-hidden>→</span>
            </Link>
            {now.more ? (
              <Link href={now.more.href} prefetch={false} className="pst__more">
                {now.more.label}
              </Link>
            ) : null}
          </p>
        </div>
        {foot}
      </div>

      <div className="pst__tray" role="group" aria-label="Choose a slide">
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className="pst__pick"
            aria-current={i === at ? "true" : undefined}
            aria-label={`Show ${s.word.join(" ")}`}
            onPointerEnter={(e) => e.pointerType === "mouse" && loadCar(s)}
            onClick={() => go(i, i < at ? "prev" : "next")}
          >
            <span className="pst__num">{String(i + 1).padStart(2, "0")}</span>
            <span className="pst__label">{s.tab}</span>
            <span className="pst__bar">
              {i === at ? <span key={`f-${at}`} className="pst__fill" onAnimationEnd={() => go(at + 1, "next")} /> : null}
            </span>
          </button>
        ))}
        <button
          type="button"
          className="pst__pause"
          aria-pressed={stopped}
          aria-label={stopped ? "Play the slides" : "Pause the slides"}
          onClick={() => setStopped((v) => !v)}
        >
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden>
            {stopped ? <path d="M6 4l10 6-10 6z" fill="currentColor" /> : <path d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" fill="currentColor" />}
          </svg>
        </button>
      </div>
    </div>
  );
}
