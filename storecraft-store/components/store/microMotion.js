/**
 * Small premium movements (owner's list of 10 animation principles, Dec 2026). Started by MotionEffects.
 *   1 squash & stretch    buttons squeeze and spring back
 *   2 anticipation        the product pulls back before it flies (and .cc-cta in globals.css)
 *   4 pose to pose        Add to Cart → "Added" → normal
 *   7 arcs                the product flies to the cart on a curve
 *   8 secondary action    the cart number bumps, a ring spreads
 *  10 exaggerated feedback  the wishlist heart bursts
 *   3 staging, 5 follow through, 6 slow in / slow out and the checkout shake are CSS only ("TEN MOVES").
 *   9 snappy timing       nothing here is longer than FLIGHT_MS, and nothing waits for it except the drawer.
 * It draws on its own layer and uses element.animate(): React's elements and the layout are never changed.
 */
export const FLIGHT_MS = 620;
const PRESSABLE = 'button,[role="button"],a[class*="btn"],a[class*="bg-["],a[style*="background"]';

let press = { el: null, at: 0 };
let layer = null;

function overlay() {
  if (!layer?.isConnected) {
    layer = document.createElement("div");
    layer.className = "cc-fx";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
  }
  return layer;
}
const put = (cls, css = "") => {
  const el = document.createElement("span");
  el.className = cls;
  el.style.cssText = css;
  overlay().append(el);
  return el;
};
const inView = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;

function heartBurst(btn) {
  const icon = btn.querySelector("svg") || btn;
  icon.animate([{ scale: "1" }, { scale: "0.7" }, { scale: "1.45" }, { scale: "1" }], { duration: 420, easing: "ease-in-out" });
  const r = icon.getBoundingClientRect();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const dot = put("cc-fx__dot", `left:${r.left + Math.min(r.width, 40) / 2}px;top:${r.top + r.height / 2}px`);
    dot.animate(
      [
        { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * 26}px), calc(-50% + ${Math.sin(a) * 26}px)) scale(0)`, opacity: 0 },
      ],
      { duration: 420, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" }
    ).onfinish = () => dot.remove();
  }
}

/** The number between − and + rolls the way it changed. */
function rollNumber(btn) {
  const t = `${btn.getAttribute("aria-label") || ""} ${btn.textContent}`.toLowerCase();
  const up = /increase|\+/.test(t);
  if (!up && !/decrease|−|–|^\s*-\s*$/.test(t)) return;
  const n = [...(btn.parentElement?.children || [])].find((c) => c !== btn && /^\s*\d+\s*$/.test(c.textContent || ""));
  n?.animate([{ transform: `translateY(${up ? 60 : -60}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 180, easing: "ease-out" });
}

export function setupPress() {
  const onClick = (e) => {
    const el = e.target?.closest?.(PRESSABLE);
    if (!el || el.disabled) return;
    press = { el, at: performance.now() };
    const r = el.getBoundingClientRect();
    if (r.height > 90 || !inView(r)) return; // photos, overlays and whole panels stay still
    // Wide buttons get less: 6% of a full-width button would be a lot of movement.
    const k = r.width > 260 ? 0.4 : 1;
    el.animate(
      [{ scale: "1 1" }, { scale: `${1 + 0.04 * k} ${1 - 0.1 * k}` }, { scale: `${1 - 0.02 * k} ${1 + 0.05 * k}` }, { scale: "1 1" }],
      { duration: 280, easing: "ease-out" }
    );
    // aria-pressed is still the old value here: taking something off the wishlist is not celebrated.
    if (/wishlist/i.test(`${el.getAttribute("aria-label") || ""} ${el.textContent}`) && el.tagName === "BUTTON" && el.getAttribute("aria-pressed") !== "true") heartBurst(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.isConnected && rollNumber(el)));
  };
  // Capture: buttons on product cards stop the click from reaching the page.
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}

export function popCart() {
  for (const btn of document.querySelectorAll('[aria-label="Cart"]')) {
    btn.classList.remove("cc-cart-pop");
    void btn.offsetWidth; // restart the animation on every add
    btn.classList.add("cc-cart-pop");
  }
}

/** A cart icon the shopper can really see (the header one can be scrolled away or covered). */
function visibleCart(from) {
  let best = null;
  for (const el of document.querySelectorAll('[aria-label="Cart"]')) {
    const r = el.getBoundingClientRect();
    if (!inView(r)) continue;
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    if (!top || !el.contains(top)) continue;
    const d = Math.hypot(x - from.x, y - from.y);
    if (!best || d > best.d) best = { x, y, d };
  }
  return best;
}

/** The photo next to the pressed button: on the card, or the big one on the product page. */
function photoFor(btn) {
  for (let box = btn.parentElement, i = 0; box && i < 9 && box !== document.body; box = box.parentElement, i++) {
    for (const im of box.querySelectorAll("img")) {
      const r = im.getBoundingClientRect();
      if (r.width >= 56 && r.height >= 56 && inView(r)) return { r, src: im.currentSrc || im.src };
    }
  }
  return null;
}

function showAdded(btn) {
  const r = btn.getBoundingClientRect();
  if (!inView(r)) return;
  const tag = put("cc-fx__added", `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${getComputedStyle(btn).borderRadius}`);
  tag.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l5 5L19.5 7" pathLength="1"/></svg>${r.width > 96 ? "<b>Added</b>" : ""}`;
  const gone = () => tag.remove();
  tag.animate([{ opacity: 0, scale: "0.94" }, { opacity: 1, scale: "1.02", offset: 0.15 }, { opacity: 1, scale: "1", offset: 0.85 }, { opacity: 0, scale: "1" }], { duration: FLIGHT_MS + 260 }).onfinish = gone;
  window.addEventListener("scroll", gone, { once: true, passive: true });
}

/** True when the product took off. */
function fly(image) {
  const btn = performance.now() - press.at < 1500 && press.el?.isConnected ? press.el : null;
  if (!btn) return false;
  showAdded(btn);
  const photo = photoFor(btn);
  const r = photo?.r || btn.getBoundingClientRect();
  const a = { x: r.left + r.width / 2, y: Math.min(window.innerHeight - 40, Math.max(40, r.top + r.height / 2)) };
  const b = visibleCart(a);
  const src = photo?.src || image;
  if (!b || b.d < 80 || !src) return false;
  const pic = put("cc-fx__pic", `background-image:url("${String(src).replace(/["\\\n]/g, "")}")`);
  // The curve: a point above the straight line, always inside the screen.
  const c = { x: (a.x + b.x) / 2 + (b.x > a.x ? -1 : 1) * Math.min(90, b.d * 0.18), y: Math.max(24, Math.min(a.y, b.y) - Math.min(120, b.d * 0.2)) };
  const size = Math.min(140, Math.max(76, r.width * 0.45));
  const at = (t) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
  const frame = (x, y, s, o = 1) => ({ transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s / 100})`, opacity: o });
  // Wind-up first: a small step back, away from the cart.
  const back = { x: a.x + Math.sign(a.x - b.x || 1) * 12, y: a.y + 14 };
  const frames = [{ ...frame(a.x, a.y, size * 0.9, 0), offset: 0 }, { ...frame(back.x, back.y, size * 1.06), offset: 0.2, easing: "ease-in" }];
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    const p = at(t);
    frames.push({ ...frame(p.x, p.y, size + (24 - size) * t ** 0.85, t === 1 ? 0.4 : 1), offset: 0.2 + 0.8 * t ** 0.8 });
  }
  pic.animate(frames, { duration: FLIGHT_MS, fill: "forwards" }).onfinish = () => {
    pic.remove();
    popCart();
    const ring = put("cc-fx__ring", `left:${b.x}px;top:${b.y}px`);
    ring.animate(
      [{ transform: "translate(-50%, -50%) scale(0.4)", opacity: 0.9 }, { transform: "translate(-50%, -50%) scale(1.8)", opacity: 0 }],
      { duration: 320, easing: "ease-out" }
    ).onfinish = () => ring.remove();
  };
  return true;
}

/**
 * A tapped product photo grows into the big photo of its page. Nothing waits for it: the page opens as
 * always, and when its photo is there a copy travels from where the small one was. Works in every browser,
 * and with the same product twice on a page (the browser's own page transitions do not).
 */
export function setupPhotoGrow() {
  let raf = 0;
  const onClick = (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.target?.closest?.("button")) return;
    const a = e.target?.closest?.("a[href]");
    if (!a || a.target === "_blank" || a.origin !== window.location.origin || a.pathname === window.location.pathname) return;
    if (!/^\/[a-z0-9-]+$/i.test(a.pathname)) return; // product pages live at /slug
    const img = [...(a.closest(".product-card,[data-product-card]") || a).querySelectorAll("img")].find((im) => im.getBoundingClientRect().width >= 90 && im.naturalWidth);
    const r = img?.getBoundingClientRect();
    if (!r || !inView(r)) return;
    const from = { x: r.left, y: r.top, w: r.width, h: r.height, src: img.currentSrc || img.src, path: a.pathname };
    const until = performance.now() + 6000;
    cancelAnimationFrame(raf);
    const wait = () => {
      const box = window.location.pathname === from.path && document.querySelector("[data-pdp-gallery]");
      if (box) grow(from, box);
      else if (performance.now() < until) raf = requestAnimationFrame(wait);
    };
    raf = requestAnimationFrame(wait);
  };
  document.addEventListener("click", onClick, true);
  return () => {
    document.removeEventListener("click", onClick, true);
    cancelAnimationFrame(raf);
  };
}

function grow(from, box) {
  const to = box.getBoundingClientRect();
  if (!inView(to)) return;
  const pic = put("cc-fx__grow", `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;background-image:url("${from.src.replace(/["\\\n]/g, "")}")`);
  const start = `translate(${from.x - to.left}px, ${from.y - to.top}px) scale(${from.w / to.width}, ${from.h / to.height})`;
  const time = { duration: 380, easing: "cubic-bezier(0.3, 0.8, 0.25, 1)" };
  // The page's own photo takes over only once the travelling one covers it.
  box.animate([{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }], time);
  pic.animate([{ transform: start, borderRadius: "14px" }, { transform: "none", borderRadius: "4px" }], time).onfinish = () => {
    const bye = () => pic.isConnected && (pic.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140 }).onfinish = () => pic.remove());
    const img = box.querySelector("img");
    if (!img || img.complete) bye();
    else {
      img.addEventListener("load", bye, { once: true });
      window.setTimeout(bye, 1500);
    }
  };
}

/** One short burst of confetti in the shop's colours, from the middle of `el`. */
export function celebrate(el) {
  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = el.getBoundingClientRect();
  if (!inView(r)) return;
  const colours = ["#c41e1e", "#111111", "#ff5a5a", "#9ca3af"];
  el.animate([{ scale: "1" }, { scale: "1.35" }, { scale: "0.95" }, { scale: "1" }], { duration: 520, easing: "ease-in-out" });
  for (let i = 0; i < 44; i++) {
    const bit = put("cc-fx__bit", `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${colours[i % 4]};${i % 3 ? "" : "border-radius:50%;width:8px;height:8px;"}`);
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
    const d = 90 + Math.random() * Math.min(240, window.innerWidth * 0.5);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const turn = (Math.random() - 0.5) * 900;
    bit.animate(
      [
        { transform: "translate(0, 0) rotate(0)", opacity: 1, easing: "cubic-bezier(0.1, 0.7, 0.4, 1)" },
        { transform: `translate(${x}px, ${y}px) rotate(${turn * 0.5}deg)`, opacity: 1, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
        { transform: `translate(${x * 1.15}px, ${y + 320}px) rotate(${turn}deg)`, opacity: 0 },
      ],
      { duration: 1300 + Math.random() * 500, fill: "forwards" }
    ).onfinish = () => bit.remove();
  }
}

/**
 * CartContext says "cart-item-fly" before it opens the drawer; detail.wait tells it how long the
 * flight takes, so the drawer opens as the product lands instead of covering it.
 */
export function setupCartFlight({ lite = false } = {}) {
  let until = 0;
  const onFly = (e) => {
    if (lite || document.hidden || !e.detail) return;
    if (fly(e.detail.image)) {
      until = performance.now() + FLIGHT_MS;
      e.detail.wait = FLIGHT_MS + 140; // the landing is seen before the drawer covers it
    }
  };
  // While a product is in the air the icon pops when it lands.
  const onAdded = () => {
    try {
      navigator.vibrate?.(12); // a tiny buzz on Android; iPhones ignore it
    } catch {
      /* not allowed here */
    }
    if (performance.now() >= until) popCart();
  };
  window.addEventListener("cart-item-fly", onFly);
  window.addEventListener("cart-item-added", onAdded);
  return () => {
    window.removeEventListener("cart-item-fly", onFly);
    window.removeEventListener("cart-item-added", onAdded);
    layer?.remove();
    layer = null;
  };
}

/** Where each panel goes when it closes. [selector inside the removed part, its last frame] */
const LEAVE = {
  ".cart-overlay": [["", { opacity: 0 }]],
  ".cart-panel": [["", { translate: "100% 0" }]],
  ".store-mobile-nav": [[".store-mobile-nav__panel", { translate: "-100% 0" }], [".store-mobile-nav__backdrop", { opacity: 0 }]],
  ".filter-sheet": [[".filter-sheet__panel", { translate: "0 100%" }], [".filter-sheet__shade", { opacity: 0 }]],
  ".store-mobile-search-sheet": [[".store-mobile-search-sheet__panel", { translate: "0 -100%" }], [".store-mobile-search-sheet__backdrop", { opacity: 0 }]],
  ".added-bar": [["", { opacity: 0, translate: "0 24px" }]],
};
const LEAVE_ANY = Object.keys(LEAVE).join(",");

/**
 * Panels slide out instead of vanishing. React removes a closed panel at once; before the next paint
 * the removed part is put on a layer of its own, moved out and thrown away. So it works for the cross,
 * the dark area, Escape and a tapped link alike, and the page is free to use straight away.
 */
export function setupLeave() {
  const scrolled = new WeakMap(); // a removed element forgets how far it was scrolled
  const onScroll = (e) => e.target instanceof Element && e.target.closest(LEAVE_ANY) && scrolled.set(e.target, e.target.scrollTop);
  const out = (el) => {
    const kind = Object.keys(LEAVE).find((k) => el.matches(k));
    if (!kind || el.dataset.leaving || el.dataset.swiped) return; // swiped away: already gone
    let box = document.querySelector(".cc-leave");
    if (!box) {
      box = document.createElement("div");
      box.className = "cc-leave";
      box.setAttribute("aria-hidden", "true");
      box.inert = true;
      document.body.append(box);
    }
    el.dataset.leaving = "1";
    box.append(el);
    for (const part of [el, ...el.querySelectorAll("*")]) if (scrolled.get(part)) part.scrollTop = scrolled.get(part);
    let left = LEAVE[kind].length;
    for (const [inside, end] of LEAVE[kind]) {
      const part = inside ? el.querySelector(inside) : el;
      const gone = () => --left <= 0 && el.remove();
      if (!part) gone();
      else part.animate([{}, end], { duration: 220, easing: "cubic-bezier(0.4, 0, 0.7, 0.4)", fill: "forwards" }).onfinish = gone;
    }
    window.setTimeout(() => el.remove(), 600); // a hidden tab does not run animations
  };
  const mo = new MutationObserver((list) => {
    for (const m of list) for (const n of m.removedNodes) if (n.nodeType === 1 && !n.isConnected && n.matches(LEAVE_ANY)) out(n);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  return () => {
    mo.disconnect();
    document.removeEventListener("scroll", onScroll, { capture: true });
    document.querySelector(".cc-leave")?.remove();
  };
}

/** Product photos that arrive while the shopper is looking fade in. A photo is never hidden before it loads. */
export function setupPhotoFade() {
  const onLoad = (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.loading !== "lazy" || img.dataset.faded || !img.closest("main")) return;
    img.dataset.faded = "1";
    const r = img.getBoundingClientRect();
    if (r.width >= 56 && inView(r)) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: "ease-out" });
  };
  document.addEventListener("load", onLoad, true);
  return () => document.removeEventListener("load", onLoad, true);
}

/** New products after a sort or filter: the ones on the screen settle in, one just after the other. */
export function settleListing() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let i = 0;
  for (const el of document.querySelectorAll("#server-product-listing .product-grid > *, #server-product-listing .pl-rows > *")) {
    if (!inView(el.getBoundingClientRect())) continue;
    el.animate([{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], { duration: 260, delay: Math.min(i++, 7) * 30, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "backwards" });
  }
}
