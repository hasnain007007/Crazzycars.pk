"use client";

/**
 * "See it on your car": the shopper picks a car, taps a part and it goes onto a real photo of that car.
 * Or they use a photo of their own car and move the part into place.
 * Their photo is only read in the browser. It is never sent to us.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useCart } from "@/context/CartContext";
import { readCar } from "@/components/store/MyCar";
import { formatPrice } from "@/lib/currency";
import { productPath } from "@/lib/productPath";
import { realCarCutout } from "@/lib/realCars";
import { TRY_ON_PLACES, partPicture } from "@/lib/tryOn/parts";
import {
  dotsOf,
  drawShape,
  flipShape,
  hits,
  moveDot,
  moveShape,
  otherSide,
  placesFor,
  resizeShape,
  shapesOnCar,
  shapesOnOwnPhoto,
} from "@/lib/tryOn/shapes";

const FIRST_CAR = "honda-civic-x-2016-2021";
const OWN_CAR_KEY = "own";
const STAGE_RATIO = 0.62;
const DROP_MS = 520;

const pictures = new Map();
function loadPicture(src) {
  if (!pictures.has(src)) {
    const job = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        pictures.delete(src);
        reject(new Error(`picture ${src}`));
      };
      img.src = src;
    });
    pictures.set(src, job);
  }
  return pictures.get(src);
}

/** How the photo sits in the canvas. q = pixels for one percent of the photo width. */
function place(W, H, photo, own) {
  const ratio = photo.height / photo.width;
  if (own) {
    const q = Math.min(W / 100, H / (100 * ratio));
    return { q, ox: (W - 100 * q) / 2, oy: (H - 100 * ratio * q) / 2 };
  }
  const q = Math.min((W * 0.94) / 100, (H * 0.9) / (100 * ratio));
  // The car stands on the floor, a little above the bottom edge.
  return { q, ox: (W - 100 * q) / 2, oy: H * 0.955 - 100 * ratio * q };
}

/** Box around a shape, in percent of the photo width. */
function boundsOf(shape) {
  if (shape.kind === "long") {
    const xs = shape.pts.map((p) => p[0]);
    const ys = shape.pts.map((p) => p[1]);
    const tall = Math.max(...shape.rise) * shape.size;
    return [Math.min(...xs), Math.min(...ys) - tall, Math.max(...xs), Math.max(...ys)];
  }
  const a = (Math.abs(shape.rot) * Math.PI) / 180;
  const w = Math.abs(shape.w * Math.cos(a)) + Math.abs(shape.h * Math.sin(a));
  const h = Math.abs(shape.w * Math.sin(a)) + Math.abs(shape.h * Math.cos(a));
  return [shape.cx - w / 2, shape.cy - h / 2, shape.cx + w / 2, shape.cy + h / 2];
}

async function readOwnPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Phone photos are 12 megapixels and more. 1600 px is plenty and keeps dragging smooth.
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function paintFloor(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#f6f7f8");
  g.addColorStop(0.66, "#e3e6ea");
  g.addColorStop(0.67, "#d3d7dc");
  g.addColorStop(1, "#e8eaed");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export default function TryOn({ cars }) {
  const { addItem } = useCart();
  const [carSlug, setCarSlug] = useState("");
  const [view, setView] = useState("front");
  const [own, setOwn] = useState(null);
  const [loaded, setLoaded] = useState({ car: "", list: null });
  const [tab, setTab] = useState("lip");
  const [picked, setPicked] = useState({});
  const [ownShapes, setOwnShapes] = useState({});
  const [selected, setSelected] = useState(null);
  const [bare, setBare] = useState(false);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [carPhoto, setCarPhoto] = useState({ src: "", img: null });

  const askedPart = useRef("");
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const fileRef = useRef(null);
  const born = useRef({});
  const drag = useRef(null);

  const car = useMemo(() => cars.find((c) => c.slug === carSlug) || null, [cars, carSlug]);
  const products = loaded.car === carSlug ? loaded.list : null;
  const failed = Boolean(carSlug) && loaded.car === carSlug && !loaded.list;
  const hasFront = Boolean(realCarCutout(carSlug) && placesFor(carSlug).length);
  const hasRear = Boolean(realCarCutout(carSlug, true) && placesFor(carSlug, true).length);
  const onOwn = view === OWN_CAR_KEY && own;
  const ratio = onOwn ? Math.min(0.95, Math.max(0.5, own.height / own.width)) : STAGE_RATIO;

  // Start with the car in the link, else the shopper's saved car, else the Civic X.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const known = (s) => s && cars.some((c) => c.slug === s) && s;
    askedPart.current = q.get("part") || "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time browser read (link, saved car)
    setCarSlug(known(q.get("car")) || known(readCar()?.slug) || known(FIRST_CAR) || cars[0]?.slug || "");
  }, [cars]);

  // The parts made for this car.
  useEffect(() => {
    if (!carSlug) return undefined;
    const stop = new AbortController();
    fetch(`/api/try-on?car=${encodeURIComponent(carSlug)}`, { signal: stop.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d) => {
        const list = Array.isArray(d?.products) ? d.products : [];
        setLoaded({ car: carSlug, list });
        const asked = list.find((p) => p.slug === askedPart.current);
        askedPart.current = "";
        const placeOf = (p) => p.part.split("-")[0];
        const first = TRY_ON_PLACES.find((t) => list.some((p) => placeOf(p) === t.id));
        setTab(asked ? placeOf(asked) : first?.id || "lip");
        if (asked) choose(asked, true);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setLoaded({ car: carSlug, list: null });
      });
    return () => stop.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new car loads new parts
  }, [carSlug]);

  // The photo under the parts.
  const src = onOwn ? "" : realCarCutout(carSlug, view === "rear")?.src || "";
  useEffect(() => {
    if (!src) return undefined;
    let off = false;
    loadPicture(src).then((img) => !off && setCarPhoto({ src, img }), () => {});
    return () => {
      off = true;
    };
  }, [src]);
  const photo = onOwn || (carPhoto.src === src ? carPhoto.img : null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(([e]) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      setSize({ W: Math.round(e.contentRect.width * dpr), H: Math.round(e.contentRect.height * dpr) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** What is on the photo now: [{ place, part, shape, i }] */
  const layers = useMemo(() => {
    const out = [];
    for (const { id } of TRY_ON_PLACES) {
      const p = picked[id];
      if (!p) continue;
      const shapes = onOwn ? ownShapes[id] || [] : shapesOnCar(carSlug, p.part, view === "rear");
      shapes.forEach((shape, i) => out.push({ place: id, part: p.part, shape, i }));
    }
    return out;
  }, [picked, ownShapes, onOwn, carSlug, view]);

  const paint = useCallback(
    async (ctx, W, H, { still = false } = {}) => {
      const list = bare && !still ? [] : layers;
      const imgs = await Promise.all(list.map((l) => loadPicture(partPicture(l.part)).catch(() => null)));
      return () => {
        ctx.clearRect(0, 0, W, H);
        paintFloor(ctx, W, H);
        if (!photo) return false;
        const { q, ox, oy } = place(W, H, photo, Boolean(onOwn));
        ctx.drawImage(photo, ox, oy, 100 * q, (100 * q * photo.height) / photo.width);
        let moving = false;
        ctx.save();
        ctx.translate(ox, oy);
        list.forEach((l, n) => {
          if (!imgs[n]) return;
          const t = still ? 1 : Math.min(1, (performance.now() - (born.current[l.place] || 0)) / DROP_MS);
          if (t < 1) moving = true;
          drawShape(ctx, imgs[n], l.shape, q, (1 - t) ** 3);
        });
        ctx.restore();
        return moving;
      };
    },
    [layers, photo, onOwn, bare]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !size.W) return undefined;
    let raf = 0;
    let off = false;
    paint(c.getContext("2d"), size.W, size.H).then((frame) => {
      if (off) return;
      if (c.width !== size.W || c.height !== size.H) {
        c.width = size.W;
        c.height = size.H;
      }
      const step = () => {
        if (!off && frame()) raf = requestAnimationFrame(step);
      };
      step();
    });
    return () => {
      off = true;
      cancelAnimationFrame(raf);
    };
  }, [paint, size]);

  function choose(p, fromLink = false) {
    const where = p.part.split("-")[0];
    if (!fromLink && picked[where]?.id === p.id) {
      remove(where);
      return;
    }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    born.current[where] = calm ? 0 : performance.now();
    setPicked((now) => ({ ...now, [where]: p }));
    setBare(false);
    if (own) {
      const r = own.height / own.width;
      // Same kind of part: keep the place they already found for it.
      setOwnShapes((now) => {
        const before = now[where];
        const fresh = shapesOnOwnPhoto(p.part, r);
        if (!before?.length) return { ...now, [where]: fresh };
        return {
          ...now,
          [where]: before.map((s) =>
            s.kind === "long" ? { ...s, rise: fresh[0].rise } : { ...s, h: (s.w * fresh[0].h) / fresh[0].w }
          ),
        };
      });
      setSelected({ place: where, i: 0 });
    }
    if (view !== OWN_CAR_KEY) {
      if (where === "rear" && hasRear) setView("rear");
      else if (where !== "rear") setView("front");
    }
  }

  function remove(where) {
    setPicked(({ [where]: _gone, ...rest }) => rest);
    setOwnShapes(({ [where]: _gone, ...rest }) => rest);
    setSelected(null);
  }

  function changeCar(slug) {
    setCarSlug(slug);
    setPicked({});
    setOwnShapes({});
    setSelected(null);
    setBare(false);
    if (view !== OWN_CAR_KEY) setView("front");
    const u = new URL(window.location.href);
    u.searchParams.set("car", slug);
    u.searchParams.delete("part");
    window.history.replaceState(window.history.state, "", u);
  }

  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const c = await readOwnPhoto(file);
      const r = c.height / c.width;
      setOwn(c);
      setOwnShapes(Object.fromEntries(Object.entries(picked).map(([k, p]) => [k, shapesOnOwnPhoto(p.part, r)])));
      const first = TRY_ON_PLACES.find((t) => picked[t.id]);
      setSelected(first ? { place: first.id, i: 0 } : null);
      setView(OWN_CAR_KEY);
    } catch {
      toast.error("We could not open this photo. Please try a JPG or a screenshot of it.");
    }
  }

  // Moving parts on their own photo.
  const changeShape = (sel, fn) =>
    setOwnShapes((now) => ({ ...now, [sel.place]: (now[sel.place] || []).map((s, i) => (i === sel.i ? fn(s) : s)) }));

  function toPhoto(e) {
    const r = canvasRef.current.getBoundingClientRect();
    const { q, ox, oy } = place(size.W, size.H, photo, true);
    const k = size.W / r.width;
    return [((e.clientX - r.left) * k - ox) / q, ((e.clientY - r.top) * k - oy) / q];
  }
  function startDrag(e, dot) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dot, last: toPhoto(e) };
  }
  function onDrag(e) {
    if (!drag.current || !selected) return;
    const [x, y] = toPhoto(e);
    const { dot, last } = drag.current;
    if (dot == null) changeShape(selected, (s) => moveShape(s, x - last[0], y - last[1]));
    else changeShape(selected, (s) => moveDot(s, dot, Math.min(104, Math.max(-4, x)), y));
    drag.current.last = [x, y];
  }
  const endDrag = () => {
    drag.current = null;
  };
  function nudge(e, dot) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const k = e.shiftKey ? 2 : 0.5;
    changeShape(selected, (s) => {
      if (dot == null) return moveShape(s, step[0] * k, step[1] * k);
      const [x, y] = dotsOf(s)[dot];
      return moveDot(s, dot, x + step[0] * k, y + step[1] * k);
    });
  }
  function tapPhoto(e) {
    if (!onOwn) return;
    const [x, y] = toPhoto(e);
    const hit = [...layers].reverse().find((l) => hits(l.shape, x, y));
    setSelected(hit ? { place: hit.place, i: hit.i } : null);
  }

  async function savePicture() {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = Math.round(1600 * ratio);
    const ctx = c.getContext("2d");
    (await paint(ctx, c.width, c.height, { still: true }))();
    const line = [onOwn ? "" : view === "rear" ? car?.rearCredit : car?.credit, "crazzycars.pk"].filter(Boolean).join("  |  ");
    ctx.font = "600 24px Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.strokeText(line, 1576, c.height - 22);
    ctx.fillStyle = "#1f2430";
    ctx.fillText(line, 1576, c.height - 22);
    const blob = await new Promise((done) => c.toBlob(done, "image/jpeg", 0.9));
    if (!blob) {
      toast.error("Could not make the picture. Please take a screenshot.");
      return;
    }
    const file = new File([blob], "my-car-crazzycars.jpg", { type: "image/jpeg" });
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch {
        /* they closed the share sheet */
      }
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  const chosen = TRY_ON_PLACES.map((t) => picked[t.id]).filter(Boolean);
  const ready = chosen.filter((p) => p.inStock && !p.requiresOptions);
  const total = ready.reduce((t, p) => t + (Number(p.price) || 0), 0);

  function addAll() {
    ready.forEach((p, i) => {
      addItem({
        productId: p.id,
        id: p.id,
        slug: p.slug,
        name: p.name,
        image: p.image,
        unitPrice: p.price,
        price: p.price,
        quantity: 1,
        variationLabel: "",
        codEnabled: p.codEnabled,
        isBulky: p.isBulky,
        advancePercentRequired: p.advancePercentRequired,
        // One flight for all of them, and the cart opens once.
        openCart: i === 0,
        fly: i === 0,
      });
    });
  }

  const tabs = TRY_ON_PLACES.map((t) => ({ ...t, list: (products || []).filter((p) => p.part.startsWith(`${t.id}-`)) })).filter((t) => t.list.length);
  const shown = tabs.find((t) => t.id === tab) || tabs[0];
  const onPhoto = onOwn ? TRY_ON_PLACES.map((t) => t.id) : [...placesFor(carSlug), ...(hasRear ? ["rear"] : [])];
  const needsOwn = shown && hasFront && !onPhoto.includes(shown.id);
  const sel = onOwn && selected && !bare ? layers.find((l) => l.place === selected.place && l.i === selected.i) : null;
  const makes = [...new Set(cars.map((c) => c.make))];
  const noPhoto = !onOwn && !hasFront;

  let frame = null;
  if (sel && photo && size.W) {
    const { q, ox, oy } = place(size.W, size.H, photo, true);
    const px = (x) => `${((ox + x * q) / size.W) * 100}%`;
    const py = (y) => `${((oy + y * q) / size.H) * 100}%`;
    const [x0, y0, x1, y1] = boundsOf(sel.shape);
    frame = { px, py, box: { left: px(x0), top: py(y0), width: `${(((x1 - x0) * q) / size.W) * 100}%`, height: `${(((y1 - y0) * q) / size.H) * 100}%` } };
  }

  return (
    <div className="tryon">
      <header className="tryon__head">
        <h1>See it on your car</h1>
        <p>Pick your car, tap a part and see the look before you order.</p>
      </header>

      <div className="tryon__left">
        <div className="tryon__bar">
          <label className="tryon__car">
            <span>Your car</span>
            <select value={carSlug} onChange={(e) => changeCar(e.target.value)} disabled={!cars.length}>
              {makes.map((m) => (
                <optgroup key={m} label={m}>
                  {cars
                    .filter((c) => c.make === m)
                    .map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button type="button" className="tryon__own" onClick={() => fileRef.current?.click()}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden>
              <path d="M4 8h3.2L9 5h6l1.8 3H20v11H4z" />
              <circle cx="12" cy="13" r="3.4" />
            </svg>
            {own ? "Change my photo" : "Use my car's photo"}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="tryon__file" onChange={pickPhoto} tabIndex={-1} aria-hidden="true" />
        </div>

        <div ref={stageRef} className="tryon__stage" id="tryon-stage" style={{ aspectRatio: `1 / ${ratio}` }}>
          <canvas
            ref={canvasRef}
            onClick={tapPhoto}
            role="img"
            aria-label={`${onOwn ? "Your car" : car?.label || "Car"}${chosen.length && !bare ? ` with ${chosen.map((p) => p.name).join(", ")}` : ""}`}
          />
          {frame ? (
            <>
              <button
                type="button"
                className="tryon__grab"
                style={frame.box}
                aria-label="Move this part. Drag it, or use the arrow keys."
                onPointerDown={(e) => startDrag(e, null)}
                onPointerMove={onDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onKeyDown={(e) => nudge(e, null)}
              />
              {dotsOf(sel.shape).map(([x, y], i) => (
                <button
                  key={i}
                  type="button"
                  className="tryon__dot"
                  style={{ left: frame.px(x), top: frame.py(y) }}
                  aria-label={sel.shape.kind === "long" ? `Dot ${i + 1}: put it on the edge of the car` : "Drag to change size and turn"}
                  onPointerDown={(e) => startDrag(e, i)}
                  onPointerMove={onDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onKeyDown={(e) => nudge(e, i)}
                />
              ))}
            </>
          ) : null}
          {noPhoto && carSlug ? (
            <div className="tryon__empty">
              <p>We do not have a photo of this car yet. Use a photo of your own car to see the parts on it.</p>
              <button type="button" onClick={() => fileRef.current?.click()}>
                Use my car&apos;s photo
              </button>
            </div>
          ) : null}
        </div>

        {onOwn ? (
          <div className="tryon__tools" role="group" aria-label="Change the selected part">
            {sel ? (
              <>
                <button type="button" onClick={() => changeShape(selected, (s) => resizeShape(s, 1 / 1.08))} aria-label="Smaller">
                  −
                </button>
                <button type="button" onClick={() => changeShape(selected, (s) => resizeShape(s, 1.08))} aria-label="Bigger">
                  +
                </button>
                <button type="button" onClick={() => changeShape(selected, flipShape)} aria-label="Turn the part around">
                  Turn
                </button>
                {(ownShapes[selected.place] || []).length < 2 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOwnShapes((now) => ({ ...now, [selected.place]: [...now[selected.place], otherSide(now[selected.place][selected.i])] }));
                      setSelected({ place: selected.place, i: 1 });
                    }}
                  >
                    Other side
                  </button>
                ) : null}
                <button type="button" onClick={() => remove(selected.place)}>
                  Remove
                </button>
              </>
            ) : (
              <p>{chosen.length ? "Tap a part on your photo to move it." : "Now tap a part below to put it on your car."}</p>
            )}
          </div>
        ) : null}

        <div className="tryon__under">
          <div className="tryon__views">
            {own && hasFront ? (
              <button type="button" aria-pressed={!onOwn && view === "front"} onClick={() => setView("front")}>
                Our photo
              </button>
            ) : hasRear ? (
              <button type="button" aria-pressed={view === "front"} onClick={() => setView("front")}>
                Front
              </button>
            ) : null}
            {hasRear ? (
              <button type="button" aria-pressed={view === "rear"} onClick={() => setView("rear")}>
                Back
              </button>
            ) : null}
            {own ? (
              <button type="button" aria-pressed={Boolean(onOwn)} onClick={() => setView(OWN_CAR_KEY)}>
                My photo
              </button>
            ) : null}
            {chosen.length ? (
              <button type="button" aria-pressed={bare} onClick={() => setBare((b) => !b)}>
                Before
              </button>
            ) : null}
            {chosen.length && photo ? (
              <button type="button" onClick={savePicture} aria-label="Save or share this picture">
                Save
              </button>
            ) : null}
          </div>
          <p className="tryon__small">
            {onOwn ? "Your photo stays on your phone. We never get it. " : "This shows the look. Real size and fit can be a little different. "}
            {!onOwn && (view === "rear" ? car?.rearCredit : car?.credit) ? (
              <Link href="/photo-credits" prefetch={false}>
                {view === "rear" ? car.rearCredit : car.credit}
              </Link>
            ) : null}
          </p>
        </div>
      </div>

      <div className="tryon__right">
        {products === null && !failed ? <p className="tryon__note">Finding parts for this car…</p> : null}
        {failed ? (
          <p className="tryon__note" role="alert">
            The parts did not load. Check your internet and <button type="button" onClick={() => window.location.reload()}>try again</button>.
          </p>
        ) : null}
        {products && !tabs.length ? (
          <p className="tryon__note">
            No parts to try on for this car yet. <Link href={`/cars/${carSlug}`}>See all its parts</Link>.
          </p>
        ) : null}

        {tabs.length ? (
          <>
            <div className="tryon__tabs" role="group" aria-label="Kind of part">
              {tabs.map((t) => (
                <button key={t.id} type="button" aria-pressed={t.id === shown.id} onClick={() => setTab(t.id)}>
                  {t.name}
                  {picked[t.id] ? <span className="tryon__on" aria-label="on the car" /> : null}
                </button>
              ))}
            </div>
            {needsOwn ? (
              <p className="tryon__note">
                {shown.id === "rear" ? "We have no photo of this car from behind." : "This part does not show on our photo of this car."}{" "}
                <button type="button" onClick={() => fileRef.current?.click()}>
                  Use your own photo
                </button>{" "}
                to see it.
              </p>
            ) : null}
            <ul className="tryon__parts">
              {shown.list.map((p) => {
                const on = picked[shown.id]?.id === p.id;
                return (
                  <li key={p.id}>
                    <button type="button" className="tryon__part" aria-pressed={on} onClick={() => choose(p)}>
                      <span className="tryon__thumb">
                        {p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.image} alt="" width={120} height={120} loading="lazy" decoding="async" />
                        ) : null}
                      </span>
                      <span className="tryon__name">{p.name}</span>
                      <span className="tryon__price">
                        {formatPrice(p.price)}
                        {!p.inStock ? <em>Out of stock</em> : p.universal ? <em>Universal</em> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}

        {chosen.length ? (
          <section className="tryon__picks" aria-label="On your car">
            <ul>
              {chosen.map((p) => (
                <li key={p.id}>
                  <Link href={productPath(p)}>{p.name}</Link>
                  <span>
                    {!p.inStock ? "Out of stock" : p.requiresOptions ? <Link href={productPath(p)}>Choose option</Link> : formatPrice(p.price)}
                  </span>
                  <button type="button" onClick={() => remove(p.part.split("-")[0])} aria-label={`Remove ${p.name}`}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {ready.length ? (
          <div className="tryon__buy">
            <p>
              <span>{ready.length === 1 ? "1 part" : `${ready.length} parts`}</span>
              <strong>{formatPrice(total)}</strong>
            </p>
            <button type="button" className="tryon__add" data-fly-from="#tryon-stage" data-btn="cart" onClick={addAll}>
              Add to cart
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
