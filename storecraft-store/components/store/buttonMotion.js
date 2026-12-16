/**
 * What moves when a shopper presses something (started by MotionEffects):
 *  - every button gives a little and shows a ripple from the finger
 *  - a choice that becomes selected pops, a heart jumps, a quantity number rolls up or down
 *  - Add to cart: the product flies along an arrow into the cart icon, the button shows "Added"
 * It only draws on top of the page and uses element.animate(), so React's own elements stay untouched.
 * Off when the phone asks for less motion.
 */

export const FLIGHT_MS = 820;
const RED = "#C41E1E";
const PRESSABLE =
  'button,[role="button"],[role="option"],summary,a[class*="btn"],a[class*="Btn"],a[class*="cta"],a[class*="bg-["],a[style*="background"]';
/** Things that are dragged, or are whole photos: a press effect is wrong there. */
const CALM = "canvas,dialog,.proom,.pbox,.tryon__dot,.tryon__grab,[data-calm]";

let lastPress = { el: null, at: 0 };
let layer = null;

function overlay() {
  if (!layer || !layer.isConnected) {
    layer = document.createElement("div");
    layer.className = "cc-fx";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
  }
  return layer;
}

const inView = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;

function ripple(el, e) {
  const r = el.getBoundingClientRect();
  if (!inView(r)) return;
  const style = getComputedStyle(el);
  const clip = document.createElement("span");
  clip.className = "cc-fx__clip";
  clip.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${style.borderRadius}`;
  const dot = document.createElement("span");
  // Keyboard presses have no position: start from the middle.
  const x = e.clientX || e.clientY ? e.clientX - r.left : r.width / 2;
  const y = e.clientX || e.clientY ? e.clientY - r.top : r.height / 2;
  const size = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
  dot.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${style.color}`;
  clip.append(dot);
  overlay().append(clip);
  dot.animate(
    [
      { transform: "scale(0)", opacity: 0.28 },
      { transform: "scale(1)", opacity: 0 },
    ],
    { duration: 480, easing: "ease-out" }
  ).onfinish = () => clip.remove();
}

const isOn = (el) =>
  ["aria-pressed", "aria-checked", "aria-selected"].some((a) => el.getAttribute(a) === "true") || /(^|\s)(is-)?(selected|active)(\s|$)/.test(String(el.className));

function pop(el, big = 1.07) {
  el.animate([{ scale: "0.94" }, { scale: String(big) }, { scale: "1" }], { duration: 340, easing: "cubic-bezier(0.3, 1.4, 0.5, 1)" });
}

/** The number next to a − or + button. */
function rollNumber(btn) {
  const box = btn.parentElement;
  const label = `${btn.getAttribute("aria-label") || ""} ${btn.textContent}`.toLowerCase();
  const up = /more|increase|plus|\+/.test(label);
  if (!box || !(up || /less|decrease|minus|−|–|^\s*-\s*$/.test(label))) return;
  const n = [...box.children].find((c) => c !== btn && /^\s*\d+\s*$/.test(c.textContent || ""));
  n?.animate(
    [
      { transform: `translateY(${up ? 70 : -70}%)`, opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 220, easing: "ease-out" }
  );
}

function heart(btn) {
  const icon = btn.querySelector("svg,span") || btn;
  icon.animate([{ scale: "1" }, { scale: "1.5" }, { scale: "0.9" }, { scale: "1" }], { duration: 480, easing: "ease-out" });
}

export function setupPress() {
  const onClick = (e) => {
    const el = e.target?.closest?.(PRESSABLE);
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true" || el.closest(CALM)) return;
    lastPress = { el, at: performance.now() };
    const r = el.getBoundingClientRect();
    // A whole panel that happens to be a button stays still.
    if (r.height > 320 || r.width > window.innerWidth * 1.1) return;
    // Tall cards only press; a ripple over a whole card would run under the bars around it.
    if (r.height < 130) ripple(el, e);
    const wasOn = isOn(el);
    if (r.width * r.height < 60000) el.animate([{ scale: "1" }, { scale: "0.96" }, { scale: "1" }], { duration: 180, easing: "ease-out" });
    if (/wishlist|favou?rite/i.test(el.getAttribute("aria-label") || "")) heart(el);
    // After React has drawn the new state.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!el.isConnected) return;
        if (!wasOn && isOn(el)) pop(el);
        rollNumber(el);
      })
    );
  };
  // Capture: card buttons stop the click from reaching the page.
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}

export function popCart() {
  for (const btn of document.querySelectorAll('[aria-label="Cart"]')) {
    btn.classList.remove("cc-cart-pop");
    // Force reflow so the animation restarts on every add.
    void btn.offsetWidth;
    btn.classList.add("cc-cart-pop");
  }
}

/** The cart icon the shopper can see. Two on screen (phones): the further one, for a clear flight. */
function visibleCart(from) {
  let best = null;
  let far = -1;
  for (const el of document.querySelectorAll('[aria-label="Cart"]')) {
    const r = el.getBoundingClientRect();
    if (!inView(r)) continue;
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    if (!top || !(el === top || el.contains(top))) continue;
    const d = Math.hypot(x - from.x, y - from.y);
    if (d > far) {
      far = d;
      best = { el, x, y };
    }
  }
  return best;
}

/** The photo of the product that was just added: on the card, or the big one on the product page. */
function photoFor(btn) {
  const asked = btn?.getAttribute("data-fly-from");
  const el = asked && document.querySelector(asked);
  if (el && inView(el.getBoundingClientRect())) return { rect: el.getBoundingClientRect(), src: "" };
  for (let box = btn?.parentElement, i = 0; box && i < 9 && box !== document.body; box = box.parentElement, i++) {
    const img = [...box.querySelectorAll("img")].find((im) => {
      const r = im.getBoundingClientRect();
      return r.width >= 56 && r.height >= 56 && inView(r);
    });
    if (img) return { rect: img.getBoundingClientRect(), src: img.currentSrc || img.src };
  }
  return null;
}

/** Green "Added" over the button for a moment. Follows the button if the page moves. */
function showAdded(btn) {
  const r = btn.getBoundingClientRect();
  if (!inView(r)) return;
  const tag = document.createElement("span");
  tag.className = "cc-fx__added";
  tag.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l5 5L19.5 7" pathLength="1"/></svg>${r.width > 96 ? "<b>Added</b>" : ""}`;
  tag.style.borderRadius = getComputedStyle(btn).borderRadius;
  overlay().append(tag);
  const until = performance.now() + FLIGHT_MS + 120;
  const follow = () => {
    const now = btn.getBoundingClientRect();
    tag.style.cssText += `;left:${now.left}px;top:${now.top}px;width:${now.width}px;height:${now.height}px`;
    if (performance.now() < until && btn.isConnected) requestAnimationFrame(follow);
    else tag.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).onfinish = () => tag.remove();
  };
  follow();
}

const SVG = "http://www.w3.org/2000/svg";
const svgEl = (name, attrs) => {
  const el = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

/** The page is scrolled and no cart icon is on screen: a small cart in the corner catches the product. */
function cornerCart() {
  const bag = document.createElement("span");
  bag.className = "cc-fx__bag";
  bag.innerHTML =
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 13H5L6 7zM9 7a3 3 0 0 1 6 0"/></svg>';
  overlay().append(bag);
  bag.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 260, easing: "cubic-bezier(0.3, 1.5, 0.5, 1)" });
  return { bag, x: window.innerWidth - 48, y: 48 };
}

/** Returns true when a flight started. */
function fly(image) {
  const btn = performance.now() - lastPress.at < 1500 && lastPress.el?.isConnected ? lastPress.el : null;
  if (!btn) return false;
  const photo = photoFor(btn);
  const rect = photo?.rect || btn.getBoundingClientRect();
  const a = { x: rect.left + rect.width / 2, y: Math.min(window.innerHeight - 40, Math.max(40, rect.top + rect.height / 2)) };
  const b = visibleCart(a) || cornerCart();
  const src = photo?.src || image;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  if (dist < 60) {
    b.bag?.remove();
    return false;
  }

  // A bow, not a straight line: it swings to the side that has room.
  const side = a.x < window.innerWidth / 2 ? -1 : 1;
  const bow = Math.min(170, dist * 0.32) * side;
  const nx = -(b.y - a.y) / dist;
  const ny = (b.x - a.x) / dist;
  const dir = Math.sign(nx * side) || 1;
  const cx = Math.min(window.innerWidth - 24, Math.max(24, (a.x + b.x) / 2 + nx * Math.abs(bow) * dir));
  const cy = Math.max(16, (a.y + b.y) / 2 + ny * Math.abs(bow) * dir);

  const svg = svgEl("svg", { class: "cc-fx__svg", width: window.innerWidth, height: window.innerHeight });
  const d = `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`;
  const edge = svgEl("path", { d, fill: "none", stroke: "#fff", "stroke-width": 8, "stroke-linecap": "round", pathLength: 1, "stroke-dasharray": "1 1", "stroke-dashoffset": 1 });
  const line = svgEl("path", { d, fill: "none", stroke: RED, "stroke-width": 4, "stroke-linecap": "round", pathLength: 1, "stroke-dasharray": "1 1", "stroke-dashoffset": 1 });
  const tip = svgEl("path", { d: "M14 0 L-9 -11 L-4 0 L-9 11 Z", fill: RED, stroke: "#fff", "stroke-width": 2, "stroke-linejoin": "round" });
  svg.append(edge, line);
  const pic = document.createElement("span");
  pic.className = "cc-fx__pic";
  if (src) pic.style.backgroundImage = `url("${String(src).replace(/["\\\n]/g, "")}")`;
  const holder = overlay();
  // The arrow tip has its own layer on top, so the photo never hides it.
  const front = svgEl("svg", { class: "cc-fx__svg", width: window.innerWidth, height: window.innerHeight });
  front.append(tip);
  holder.append(svg, pic, front);

  const N = 24;
  const total = line.getTotalLength();
  const at = (t) => line.getPointAtLength(total * t);
  const tipFrames = [];
  const picFrames = [];
  const start = Math.min(150, Math.max(84, rect.width * 0.5));
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = at(t);
    const q = at(Math.min(1, t + 0.02));
    const o = at(Math.max(0, t - 0.02));
    const turn = (Math.atan2(q.y - o.y, q.x - o.x) * 180) / Math.PI;
    tipFrames.push({ transform: `translate(${p.x}px, ${p.y}px) rotate(${turn}deg)` });
    // The photo follows right behind the arrow, gets smaller on the way, and drops into the cart with it.
    const size = start + (26 - start) * t ** 0.8;
    const behind = ((size / 2 + 16) / total) * (1 - t ** 8);
    const f = at(Math.max(0, t - behind));
    picFrames.push({ transform: `translate(${f.x}px, ${f.y}px) translate(-50%, -50%) scale(${size / 100})` });
  }
  const timing = { duration: FLIGHT_MS, easing: "cubic-bezier(0.5, 0.05, 0.4, 1)", fill: "forwards" };
  // The line is drawn behind the arrow, then its tail catches up.
  edge.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], timing);
  line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], timing);
  pic.animate(picFrames, timing);
  tip.animate(tipFrames, timing).onfinish = () => {
    pic.remove();
    front.remove();
    popCart();
    if (b.bag) {
      b.bag.animate([{ scale: "1" }, { scale: "1.22" }, { scale: "1" }], { duration: 300 });
      b.bag.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 300, fill: "forwards" }).onfinish = () => b.bag.remove();
    }
    const ring = document.createElement("span");
    ring.className = "cc-fx__ring";
    ring.style.cssText = `left:${b.x}px;top:${b.y}px`;
    holder.append(ring);
    ring.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.4)", opacity: 0.9 },
        { transform: "translate(-50%, -50%) scale(1.9)", opacity: 0 },
      ],
      { duration: 360, easing: "ease-out" }
    ).onfinish = () => ring.remove();
    const gone = { duration: 260, easing: "ease-in", fill: "forwards" };
    edge.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }], gone);
    line.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }], gone).onfinish = () => svg.remove();
  };
  showAdded(btn);
  return true;
}

/**
 * CartContext asks before it opens the cart drawer ("cart-item-fly"): detail.wait says how long
 * the flight takes, so the drawer opens when the product lands and not on top of it.
 */
export function setupCartFlight() {
  let flying = 0;
  const onFly = (e) => {
    if (document.hidden || !e.detail) return;
    if (fly(e.detail.image)) {
      flying = performance.now() + FLIGHT_MS;
      e.detail.wait = FLIGHT_MS + 300;
    }
  };
  const onAdded = () => {
    // While a product is in the air the icon pops on landing.
    if (performance.now() >= flying) popCart();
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
