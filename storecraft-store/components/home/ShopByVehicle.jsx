"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchCarCatalogClient, seedCarCatalogClient } from "@/lib/fetchCarCatalogClient";
import { stripBrandPrefix, vehicleCardModelLabel } from "@/lib/carCatalogDisplay";
import {
  dedupeOverlappingVehicleGens,
  resolveVehicleImageUrl,
} from "@/lib/carCatalogCopy";
import {
  cardImageUrl,
  localMediaDerivative,
  localMediaPath,
  localMediaSrcSet,
} from "@/lib/cloudinaryImage";
import { realCarCutout } from "@/lib/realCars";
import { VehicleImageFallback } from "@/components/store/VehicleImageFallback";

function yearLabel(v) {
  const from = v.yearFrom;
  const to = v.yearTo;
  if (!from) return "";
  if (to == null || to >= new Date().getFullYear()) return `${from}–Present`;
  return `${from}–${to}`;
}

/** True when the device can hover with a fine pointer (desktop/laptop). */
function canAutoScrollRail() {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}

/** Stop an in-flight smooth scroll so a tap is not cancelled mid-animation. */
function freezeScroller(el) {
  if (!el) return;
  const x = el.scrollLeft;
  el.scrollTo({ left: x, behavior: "auto" });
}

/**
 * Vehicle card — on touch, open on a stationary finger-up so horizontal
 * scroll / leftover smooth auto-scroll cannot swallow the navigation.
 */
function VehicleCard({ v, priority = false }) {
  const router = useRouter();
  const tapRef = useRef(null);
  const [imgFailed, setImgFailed] = useState(false);
  // The real car alone, standing on the turntable; other cars show their uploaded photo.
  const cut = realCarCutout(v.slug);
  const srcSet =
    v.image && String(v.image).includes("/media/")
      ? localMediaSrcSet(v.image, { mode: "card" })
      : "";


  function onPointerDown(e) {
    if (e.pointerType === "mouse") return;
    tapRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    freezeScroller(e.currentTarget.closest(".sbv-slider"));
  }

  function onPointerMove(e) {
    const tap = tapRef.current;
    if (!tap || tap.id !== e.pointerId) return;
    if (Math.abs(e.clientX - tap.x) > 10 || Math.abs(e.clientY - tap.y) > 10) {
      tap.moved = true;
    }
  }

  function onPointerUp(e) {
    const tap = tapRef.current;
    tapRef.current = null;
    if (!tap || tap.id !== e.pointerId || tap.moved) return;
    // Touch taps often lose the synthetic click when a scroll container moved.
    e.preventDefault();
    router.push(v.href);
  }

  function onPointerCancel() {
    tapRef.current = null;
  }

  const modelLabel = vehicleCardModelLabel(v) || v.model;
  const label = `${v.make} ${modelLabel}${yearLabel(v) ? ` ${yearLabel(v)}` : ""}`;

  return (
    <Link
      href={v.href}
      data-vehicle-card
      // No aria-label: the visible make/model/years text is the accessible name
      // (an aria-label that differs from it fails WCAG 2.5.3 Label in Name).
      title={label}
      className="sbv-card group flex w-[128px] shrink-0 flex-col items-center gap-1.5 text-inherit no-underline md:w-[156px]"
      style={{ scrollSnapAlign: "start", WebkitTapHighlightColor: "rgba(196, 30, 30, 0.15)" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      draggable={false}
    >
      <span className="sbv-ring relative flex h-[118px] w-[118px] items-center justify-center overflow-hidden rounded-full border-2 border-[#E8E8E8] bg-white transition group-hover:border-[#C41E1E] group-hover:shadow-[0_8px_18px_rgba(196,30,30,0.16)] md:h-[148px] md:w-[148px]">
        {cut && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            data-cut=""
            src={cut.small}
            alt=""
            width={360}
            height={Math.round((360 * cut.height) / cut.width)}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "low"}
            draggable={false}
            onError={() => setImgFailed(true)}
          />
        ) : v.image && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cardImageUrl(v.image, 400) || v.image}
            srcSet={srcSet || undefined}
            alt={`${[v.make, modelLabel].filter(Boolean).join(" ").trim() || "Vehicle"} accessories`}
            width={148}
            height={148}
            sizes="(max-width: 768px) 118px, 148px"
            className="h-full w-full object-cover object-center transition group-hover:scale-[1.04]"
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "low"}
            draggable={false}
            onError={(e) => {
              const img = e.currentTarget;
              const raw = localMediaPath(v.image) || String(v.image || "").split("?")[0];
              const mid = raw.includes("/media/") ? localMediaDerivative(raw, "800") : "";
              const cur = String(img.getAttribute("src") || "").split("?")[0];
              if (mid && cur !== mid) {
                img.src = mid;
                return;
              }
              setImgFailed(true);
            }}
          />
        ) : (
          <VehicleImageFallback className="h-full w-full" />
        )}
      </span>
      <span className="sbv-make max-w-full truncate text-center text-[10px] font-extrabold tracking-wider text-[#C41E1E] uppercase md:text-[11px]">
        {v.make}
      </span>
      <span className="sbv-model font-heading max-w-full truncate text-center text-[12px] font-bold leading-tight text-[#111111] md:text-sm">
        {modelLabel}
      </span>
      {yearLabel(v) ? (
        <span className="sbv-years max-w-full truncate text-center text-[10px] text-[#4B5563] md:text-[11px]">
          {yearLabel(v)}
        </span>
      ) : null}
    </Link>
  );
}

function mapCatalogToItems(data) {
  if (!data) return [];
  const vehicles = Array.isArray(data?.vehicles) ? data.vehicles : [];
  const popular = Array.isArray(data?.popular) ? data.popular : [];
  const source = vehicles.length ? vehicles : popular;
  if (source.length) {
    return dedupeOverlappingVehicleGens(
      source
        .map((p, idx) => {
          const slug = String(p.slug || "")
            .trim()
            .replace(/^\/+|\/+$/g, "");
          // Never emit /cars/[object Object], /cars/undefined, or empty slugs (T10g).
          if (!slug || slug === "[object Object]" || slug === "undefined") return null;
          return {
            make: p.make,
            model: vehicleCardModelLabel(p) || stripBrandPrefix(p.make, p.model || p.nickname || p.generation),
            generation: p.generation,
            nickname: p.nickname,
            displayName: p.displayName,
            slug,
            yearFrom: p.yearFrom,
            yearTo: p.yearTo,
            image: resolveVehicleImageUrl(p.image, slug),
            href: `/cars/${slug}`,
            sortIndex: idx,
            isPopular: Boolean(p.isPopular),
            popularOrder: Number(p.popularOrder) || 9999,
          };
        })
        .filter(Boolean)
    );
  }
  const carData = data?.carData || {};
  const flat = [];
  for (const [make, models] of Object.entries(carData)) {
    for (const m of models || []) {
      const entry = { ...m, make };
      flat.push({
        make,
        model:
          vehicleCardModelLabel(entry) ||
          stripBrandPrefix(make, m.model || m.nickname || m.generation),
        generation: m.generation,
        nickname: m.nickname,
        displayName: m.displayName,
        slug: m.slug,
        yearFrom: m.yearFrom,
        yearTo: m.yearTo,
        image: resolveVehicleImageUrl(m.image, m.slug),
        href: `/cars/${m.slug}`,
        sortIndex: flat.length,
        isPopular: Boolean(m.isPopular),
        popularOrder: Number(m.popularOrder) || 9999,
      });
    }
  }
  return dedupeOverlappingVehicleGens(flat).sort((a, b) => {
    if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
    if (a.isPopular && b.isPopular) return a.popularOrder - b.popularOrder;
    return `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`);
  });
}

/**
 * Compact vehicle browser — circular photos + single-line make chips + auto-scroll.
 */
export default function ShopByVehicle({ initialCatalog = null }) {
  const seeded = mapCatalogToItems(initialCatalog);
  const [items, setItems] = useState(seeded);
  const [loading, setLoading] = useState(!seeded.length);
  const [activeMake, setActiveMake] = useState("");
  const scrollerRef = useRef(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    const fromProps = mapCatalogToItems(initialCatalog);
    if (fromProps.length) {
      seedCarCatalogClient(initialCatalog);
      setItems(fromProps);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    fetchCarCatalogClient()
      .then((data) => {
        if (cancelled) return;
        setItems(mapCatalogToItems(data));
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialCatalog]);

  const byMake = useMemo(() => {
    const map = new Map();
    for (const v of items) {
      const make = v.make || "Other";
      if (!map.has(make)) map.set(make, []);
      map.get(make).push(v);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const visible = useMemo(() => {
    if (!activeMake) return items;
    return items.filter((i) => i.make === activeMake);
  }, [items, activeMake]);

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTo({ left: 0, behavior: "smooth" });
  }, [activeMake]);

  function scrollByCards(dir) {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector("[data-vehicle-card]");
    const step = card ? card.getBoundingClientRect().width + 10 : el.clientWidth * 0.7;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }

  useEffect(() => {
    if (loading || visible.length < 4) return undefined;
    const el = scrollerRef.current;
    if (!el) return undefined;

    // Phones: never auto-scroll — smooth scrollBy cancels tap → link navigation.
    if (!canAutoScrollRail()) return undefined;

    let resumeTimer = 0;
    const pause = () => {
      pausedRef.current = true;
      freezeScroller(el);
      if (resumeTimer) window.clearTimeout(resumeTimer);
    };
    const scheduleResume = () => {
      if (resumeTimer) window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        pausedRef.current = false;
      }, 4000);
    };

    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", scheduleResume);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", scheduleResume);
    el.addEventListener("wheel", pause, { passive: true });
    el.addEventListener("pointerdown", pause, { passive: true });

    const tick = () => {
      if (pausedRef.current || !scrollerRef.current) return;
      const node = scrollerRef.current;
      const max = node.scrollWidth - node.clientWidth;
      if (max <= 8) return;
      const card = node.querySelector("[data-vehicle-card]");
      const gap = 10;
      const step = card
        ? card.getBoundingClientRect().width + gap
        : Math.max(110, node.clientWidth * 0.28);
      if (node.scrollLeft >= max - 12) {
        node.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        node.scrollBy({ left: step, behavior: "smooth" });
      }
    };

    const id = window.setInterval(tick, 3200);
    return () => {
      window.clearInterval(id);
      if (resumeTimer) window.clearTimeout(resumeTimer);
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", scheduleResume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", scheduleResume);
      el.removeEventListener("wheel", pause);
      el.removeEventListener("pointerdown", pause);
    };
  }, [loading, visible.length, activeMake]);

  if (!loading && !items.length) return null;

  return (
    <section id="shop-by-vehicle" className="sbv overflow-x-hidden border-t border-[#EFEFEF] bg-[#F8F8F8] py-3.5 md:py-[18px]">
      <div className="store-container">
        <div className="sbv-head mb-2.5 flex items-baseline justify-between gap-3">
          <div className="sbv-head__titles flex flex-wrap items-baseline gap-x-3.5 gap-y-2">
            <h2 className="sbv-title font-heading m-0 text-[16px] font-bold leading-tight text-[#111111] md:text-[22px]">
              Shop By Your Vehicle
            </h2>
            <Link
              href="/cars"
              className="sbv-all text-[11px] font-bold whitespace-nowrap text-[#C41E1E] hover:underline md:text-xs"
            >
              View all →
            </Link>
          </div>
        </div>

        {!loading && byMake.length > 0 ? (
          <div
            className="sbv-pills mb-3 flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Filter by make"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!activeMake}
              onClick={() => setActiveMake("")}
              className={`sbv-pill h-7 shrink-0 rounded-full px-2.5 text-[10px] font-bold whitespace-nowrap transition md:text-[11px] ${
                !activeMake
                  ? "is-on border border-[#C41E1E] bg-[#C41E1E] text-white"
                  : "border border-[#E5E7EB] bg-white text-[#374151] hover:border-[#C41E1E]/45"
              }`}
            >
              All · {items.length}
            </button>
            {byMake.map(([make, list]) => (
              <button
                key={make}
                type="button"
                role="tab"
                aria-selected={activeMake === make}
                onClick={() => setActiveMake(make)}
                className={`sbv-pill h-7 shrink-0 rounded-full px-2.5 text-[10px] font-bold whitespace-nowrap transition md:text-[11px] ${
                  activeMake === make
                    ? "is-on border border-[#C41E1E] bg-[#C41E1E] text-white"
                    : "border border-[#E5E7EB] bg-white text-[#374151] hover:border-[#C41E1E]/45"
                }`}
              >
                {make} · {list.length}
              </button>
            ))}
          </div>
        ) : null}

        <div className="sbv-rail relative">
          {visible.length > 4 ? (
            <>
              <button
                type="button"
                aria-label="Scroll vehicles left"
                onClick={() => scrollByCards(-1)}
                className="sbv-nav sbv-nav--prev absolute top-[52px] left-0 z-10 hidden h-8 w-8 -translate-y-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-lg text-[#111111] shadow-sm md:flex"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Scroll vehicles right"
                onClick={() => scrollByCards(1)}
                className="sbv-nav sbv-nav--next absolute top-[52px] right-0 z-10 hidden h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-lg text-[#111111] shadow-sm md:flex"
              >
                ›
              </button>
            </>
          ) : null}

          <div
            ref={scrollerRef}
            className="sbv-slider flex gap-2.5 overflow-x-auto px-1 pb-1.5 md:gap-3 md:px-9"
            style={{
              scrollSnapType: "x proximity",
              WebkitOverflowScrolling: "touch",
              // pan-x alone blocks vertical page scroll while the finger is on this rail
              touchAction: "pan-x pan-y",
              scrollbarWidth: "thin",
            }}
          >
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="sbv-card flex w-[128px] shrink-0 flex-col items-center gap-1.5 md:w-[156px]"
                    aria-hidden
                  >
                    <span className="sbv-ring block h-[118px] w-[118px] animate-pulse rounded-full bg-[#E8E8E8] md:h-[148px] md:w-[148px]" />
                    <span className="h-2 w-[70%] rounded bg-[#E8E8E8]" />
                    <span className="h-2 w-[45%] rounded bg-[#E8E8E8]" />
                  </div>
                ))
              : visible.map((v, i) => (
                  <VehicleCard key={`${v.make}-${v.slug}`} v={v} priority={i < 4} />
                ))}
          </div>
        </div>
      </div>
    </section>
  );
}
