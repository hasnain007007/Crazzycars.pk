"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HERO_PRODUCT_SIZES, heroProductSrc, heroProductSrcSet } from "@/lib/heroSlides";

/** Fetch a product photo before it comes on stage, so it never pops in half loaded. */
function loadProduct(p) {
  const img = new Image();
  img.sizes = HERO_PRODUCT_SIZES;
  img.srcset = heroProductSrcSet(p);
  return img.decode().catch(() => {});
}

const STREAKS = 7;

/**
 * The homepage banner: CrazzyCars.pk on a dark night stage. Red and white light streaks pass
 * like car lights on a highway; the brand line sits on the left; on the right our best sellers
 * take turns under a spotlight that takes the colour of each product's own light.
 * Products are shown as products only. The mouse tilts the product; phones swipe.
 * The first product, every word and every link are in the server HTML. Styles: `.bsx` in globals.css.
 */
export default function BrandShowcase({ products, count, prepaidPercent, booking }) {
  const stage = useRef(null);
  const wanted = useRef(0);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [away, setAway] = useState(false);
  const [loaded, setLoaded] = useState(() => [0]);

  const go = async (next) => {
    const n = (next + products.length) % products.length;
    wanted.current = n;
    if (n === at) return;
    await loadProduct(products[n]);
    if (wanted.current !== n) return;
    setLoaded((l) => (l.includes(n) ? l : [...l, n]));
    setAt(n);
  };

  // Warm the next product while this one is showing.
  useEffect(() => {
    const t = window.setTimeout(() => loadProduct(products[(at + 1) % products.length]), 1200);
    return () => window.clearTimeout(t);
  }, [at, products]);

  // Off screen: stop the clock.
  useEffect(() => {
    const el = stage.current;
    if (!el || !("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Mouse tilt: the product and its light read --px / --py (-0.5 … 0.5).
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
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.4 * Math.abs(e.clientY - s.y)) go(at + (dx < 0 ? 1 : -1));
  };

  const now = products[at];
  return (
    <div
      ref={stage}
      className="bsx"
      style={{ "--glow": now.glow }}
      data-held={held || away ? "" : undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
      <span className="bsx__streaks" aria-hidden>
        {Array.from({ length: STREAKS }, (_, i) => (
          <span key={i} className="bsx__streak" style={{ "--n": i }} />
        ))}
      </span>
      <span className="bsx__grain" aria-hidden />

      <div className="bsx__inner">
        <div className="bsx__copy">
          <h1 className="bsx__lockup">
            <svg className="bsx__swoosh" viewBox="0 0 120 28" aria-hidden>
              <path d="M2 24 C 30 8, 70 2, 118 10" />
            </svg>
            <span className="bsx__wm">CrazzyCars.pk</span>
            <span className="bsx__kw">Car Accessories in Pakistan · Gujranwala</span>
          </h1>
          <p className="bsx__title">
            <span className="bsx__tl">Gaari wohi,</span>
            <span className="bsx__tl bsx__tl--red">andaz naya.</span>
          </p>
          <p className="bsx__sub">
            {count ? `${count} accessories` : "Accessories"} for the cars Pakistan drives. Cash on Delivery
            nationwide from {booking} booking, or pay in full and save {prepaidPercent}%.
          </p>
          <p className="bsx__ctas">
            <Link href="/shop" prefetch={false} className="bsx__cta">
              Shop now <span aria-hidden>→</span>
            </Link>
            <a href="#shop-by-car" className="bsx__ghost">
              Find parts for my car
            </a>
          </p>
        </div>

        <div className="bsx__show" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (start.current = null)}>
          <span className="bsx__beam" aria-hidden />
          <span className="bsx__halo" aria-hidden />
          <span className="bsx__floor" aria-hidden />
          {products.map((p, i) => (
            <Link
              key={p.id}
              href={p.href}
              prefetch={false}
              className="bsx__item"
              data-on={i === at ? "" : undefined}
              tabIndex={-1}
              aria-hidden
              style={{ "--ar": (p.w / p.h).toFixed(3) }}
            >
              {loaded.includes(i) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={heroProductSrc(p, 480)}
                  srcSet={heroProductSrcSet(p)}
                  sizes={HERO_PRODUCT_SIZES}
                  width={p.w}
                  height={p.h}
                  alt=""
                  fetchPriority={i === 0 ? "high" : undefined}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                />
              ) : null}
            </Link>
          ))}

          <div key={now.id} className="bsx__card">
            <span className="bsx__tag">Best seller</span>
            <Link href={now.href} prefetch={false} className="bsx__name">
              {now.name} <span aria-hidden>→</span>
            </Link>
            {now.price ? (
              <span className="bsx__amt">
                {now.price}
                {now.was ? <s>{now.was}</s> : null}
              </span>
            ) : null}
          </div>

          <div className="bsx__dots" role="group" aria-label="Best sellers">
            {products.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className="bsx__dot"
                aria-current={i === at ? "true" : undefined}
                aria-label={`Show ${p.name}`}
                onPointerEnter={(e) => e.pointerType === "mouse" && loadProduct(p)}
                onClick={() => go(i)}
              >
                {i === at ? <span key={`f-${at}`} className="bsx__fill" onAnimationEnd={() => go(at + 1)} /> : null}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
