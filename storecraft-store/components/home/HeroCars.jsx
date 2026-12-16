"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { readCar } from "@/components/store/MyCar";
import { BANNER_CARS, BANNER_SIZES, bannerSrcSet } from "@/lib/realCars";

const small = (car) => `/real-cars/banner/${car.id}-820.webp`;

/** Fetch the car before it drives in, so it never pops in half loaded. */
function loadCar(car) {
  const img = new Image();
  img.sizes = BANNER_SIZES;
  img.srcset = bannerSrcSet(car);
  return img.decode().catch(() => {});
}

/**
 * The homepage banner: real photos of the cars people here own. Pick yours and it drives in.
 * The first car, its link and every word are in the server HTML, so it all works without JavaScript.
 */
export default function HeroCars({ head, foot }) {
  const stage = useRef(null);
  const wanted = useRef(BANNER_CARS[0].id);
  const [car, setCar] = useState(BANNER_CARS[0]);
  const [gone, setGone] = useState(null);

  const pick = async (next) => {
    wanted.current = next.id;
    if (next.id === car.id) return;
    await loadCar(next);
    if (wanted.current !== next.id) return;
    setGone(car);
    setCar(next);
  };

  // Came back? Their own car drives in (car pages remember the last car looked at).
  useEffect(() => {
    const mine = BANNER_CARS.find((c) => c.slug === readCar()?.slug);
    if (!mine || mine.id === BANNER_CARS[0].id) return undefined;
    const t = window.setTimeout(() => {
      if (wanted.current === BANNER_CARS[0].id) pick(mine);
    }, 1200);
    return () => window.clearTimeout(t);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Depth: car, name and floor move by different amounts with the mouse and while the page scrolls.
  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let raf = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      raf = 0;
      el.style.setProperty("--mx", x.toFixed(3));
      el.style.setProperty("--sy", y.toFixed(3));
    };
    const queue = () => {
      raf ||= requestAnimationFrame(paint);
    };
    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX / window.innerWidth - 0.5;
      queue();
    };
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0) return;
      y = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
      queue();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const href = `/cars/${car.slug}`;
  return (
    <>
      <div className="brand-hero__copy">
        {head}
        <div className="brand-hero__actions">
          <Link href={href} prefetch={false} className="brand-hero__btn brand-hero__btn--primary">
            Shop {car.name} parts <span aria-hidden>→</span>
          </Link>
          <Link href="/cars" className="brand-hero__btn brand-hero__btn--ghost">
            See all cars
          </Link>
        </div>
        {foot}
      </div>

      <div className="hc">
        <div ref={stage} className="hc__stage">
          <p key={`w-${car.id}`} className="hc__word" data-in={gone ? "" : undefined} style={{ "--n": car.word.length }} aria-hidden>
            {car.word}
          </p>
          {gone ? (
            <div key={`out-${gone.id}`} className="hc__car" data-face={gone.face} data-out="" aria-hidden onAnimationEnd={() => setGone(null)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={small(gone)} srcSet={bannerSrcSet(gone)} sizes={BANNER_SIZES} width={1500} height={gone.h} alt="" draggable={false} />
            </div>
          ) : null}
          <Link key={car.id} href={href} prefetch={false} className="hc__car" data-face={car.face} data-in={wanted.current !== BANNER_CARS[0].id || gone ? "" : undefined} tabIndex={-1}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={small(car)}
              srcSet={bannerSrcSet(car)}
              sizes={BANNER_SIZES}
              width={1500}
              height={car.h}
              alt={`${car.full}, real photo`}
              fetchPriority="high"
              loading="eager"
              decoding="async"
              draggable={false}
            />
          </Link>
          <Link href="/photo-credits" prefetch={false} className="hc__credit">
            Photo: {car.by}, {car.licence}
          </Link>
        </div>
        <div className="hc__pick scrollbar-hidden" role="group" aria-label="Choose your car">
          {BANNER_CARS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="hc__btn"
              aria-pressed={c.id === car.id}
              onPointerEnter={(e) => e.pointerType === "mouse" && loadCar(c)}
              onClick={() => pick(c)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/real-cars/banner/${c.id}-thumb.webp`} alt="" width={84} height={Math.round((84 * c.h) / 1500)} decoding="async" draggable={false} />
              {c.name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
