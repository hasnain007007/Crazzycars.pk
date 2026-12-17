/**
 * Swipe a panel away: cart to the right, menu to the left, filters down (from their top bar).
 * The panel follows the finger; a short swipe springs back. It then presses the panel's own close
 * button, so closing always runs the same code as a tap.
 */
const PANELS = [
  { panel: ".cart-panel", axis: "x", dir: 1, close: 'button[aria-label="Close cart"]' },
  { panel: ".store-mobile-nav__panel", axis: "x", dir: -1, close: ".store-mobile-nav__close" },
  { panel: ".filter-sheet__panel", axis: "y", dir: 1, close: "[data-sheet-close]", from: ".filter-sheet__head" },
];

/** Far enough, or a quick flick. */
export function shouldClose(distance, size, speed) {
  return distance > Math.min(130, size * 0.3) || (distance > 36 && speed > 0.5);
}

export function setupSwipeClose() {
  let g = null;

  const place = (d) => (g.kind.axis === "x" ? `${d * g.kind.dir}px 0` : `0 ${d * g.kind.dir}px`);
  const down = (e) => {
    if (g || e.pointerType === "mouse" || !e.isPrimary || window.innerWidth >= 768) return;
    const t = e.target;
    if (!(t instanceof Element) || t.closest("input,textarea,select")) return;
    // The phone's own "back" swipe starts at the very edge.
    if (e.clientX < 20 || e.clientX > window.innerWidth - 20) return;
    for (const kind of PANELS) {
      const el = t.closest(kind.panel);
      if (!el || (kind.from && !t.closest(kind.from))) continue;
      g = { kind, el, id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), d: 0, on: false };
      return;
    }
  };
  const move = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    const along = (g.kind.axis === "x" ? dx : dy) * g.kind.dir;
    const across = Math.abs(g.kind.axis === "x" ? dy : dx);
    if (!g.on) {
      if (across > 12 && across > along) return void (g = null); // scrolling, not swiping
      if (along < 12) return;
      g.on = true;
    }
    g.d = Math.max(0, along);
    g.el.style.translate = place(g.d);
  };
  const up = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const { el, kind, d, on, at } = g;
    if (!on) return void (g = null);
    const size = kind.axis === "x" ? el.offsetWidth : el.offsetHeight;
    const go = e.type === "pointerup" && shouldClose(d, size, d / Math.max(1, performance.now() - at));
    const from = place(d);
    const to = place(go ? size : 0);
    g = null;
    const anim = el.animate([{ translate: from }, { translate: to }], { duration: go ? 160 : 220, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "forwards" });
    anim.onfinish = () => {
      el.style.translate = "";
      if (go) el.dataset.swiped = "1"; // it has left already: setupLeave must not show it again
      if (go) (el.querySelector(kind.close) || document.querySelector(kind.close))?.click();
      else anim.cancel();
    };
    // A swipe that ends on a link or button must not also press it.
    const stop = (ev) => {
      if (!ev.isTrusted) return;
      ev.preventDefault();
      ev.stopPropagation();
    };
    window.addEventListener("click", stop, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 60);
  };

  document.addEventListener("pointerdown", down, { passive: true });
  document.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", up);
  return () => {
    document.removeEventListener("pointerdown", down);
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", up);
  };
}
