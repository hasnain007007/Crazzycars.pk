/**
 * Places a part on a car photo and draws it.
 * All positions are percent of the picture width, so they work at any size.
 *   long part { kind: "long", pts: [[x, y]…], u: [0…1], rise: [start, end], size }
 *   box part  { kind: "box", cx, cy, w, h, rot, flip }
 */
import { drawBent } from "./bend.js";
import { CAR_FIT, CAR_REAR_FIT } from "./cars.js";
import { TRY_ON_PARTS } from "./parts.js";

const LIP_U = [0, 0.12, 0.45, 0.82, 1];
const rad = (deg) => (deg * Math.PI) / 180;

const has = (obj, key) => Object.hasOwn(obj, String(key || ""));

/** Kinds of parts this car photo can show. */
export function placesFor(slug, rear = false) {
  if (rear) return has(CAR_REAR_FIT, slug) ? ["rear"] : [];
  const f = has(CAR_FIT, slug) ? CAR_FIT[slug] : null;
  if (!f) return [];
  return [f.lip && "lip", f.sill && "sill", f.mirror && "mirror", f.window && "louver", f.handle && "handle"].filter(Boolean);
}

/** Where the part sits on our photo of this car. Empty list: it cannot be shown on it. */
export function shapesOnCar(slug, partId, rear = false) {
  const part = has(TRY_ON_PARTS, partId) ? TRY_ON_PARTS[partId] : null;
  if (!part) return [];
  if (part.place === "rear") {
    const pts = has(CAR_REAR_FIT, slug) && rear ? CAR_REAR_FIT[slug].rear : null;
    if (!pts) return [];
    const len = Math.abs(pts[2][0] - pts[0][0]);
    const tall = (part.h * len) / part.w;
    return [{ kind: "long", pts, u: [0, 0.4, 1], rise: [tall, tall], size: 1 }];
  }
  const f = has(CAR_FIT, slug) ? CAR_FIT[slug] : null;
  if (!f || rear) return [];
  const face = f.lip[0][0] < f.lip[4][0] ? "l" : "r";

  if (part.place === "lip") {
    const tall = (part.h * Math.abs(f.lip[4][0] - f.lip[0][0])) / part.w;
    return [{ kind: "long", pts: f.lip.map(([x, y]) => [x, y + 0.55]), u: LIP_U, rise: [tall * 0.62, tall * 0.86], size: 1 }];
  }
  if (part.place === "sill" && f.sill) {
    const [[ax, ay], [bx, by]] = f.sill;
    const tall = part.h * Math.max(Math.hypot(bx - ax, by - ay) / part.w, 0.0208);
    return [
      {
        kind: "long",
        pts: [[ax, ay + 0.4], [(ax + bx) / 2, (ay + by) / 2 + 0.4], [bx, by + 0.4]],
        u: [0, 0.5, 1],
        rise: [tall * 1.15, tall * 0.85],
        size: 1,
      },
    ];
  }
  const box = part.place === "mirror" ? f.mirror : part.place === "louver" ? f.window : null;
  if (box) {
    const [x0, y0, x1, y1] = box;
    // The pointed Batman cover is narrow at its tip: a bit bigger, or the old mirror looks out from behind it.
    const [gw, gh] = partId === "mirror-batman" ? [1.13, 1.2] : part.place === "mirror" ? [1.04, 1] : [1, 1];
    return [{ kind: "box", cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: (x1 - x0) * gw, h: (y1 - y0) * gh, rot: 0, flip: part.face !== face }];
  }
  if (part.place === "handle" && f.handle) {
    // Door handles lean the same way as the line between them (or the skirt line, for one handle).
    const [a, b] = f.handle.length > 1 ? f.handle : f.sill || [[0, 0], [1, 0]];
    const slope = (Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * 180) / Math.PI;
    const rot = b[0] > a[0] ? slope : -slope;
    return f.handle.map(([x, y], i) => {
      const w = i ? 5 : 5.6;
      return { kind: "box", cx: x, cy: y, w, h: (w * part.h) / part.w, rot, flip: part.face !== face };
    });
  }
  return [];
}

/** Starting place on the shopper's own photo. ratio = picture height / width. They move it from there. */
export function shapesOnOwnPhoto(partId, ratio) {
  const part = has(TRY_ON_PARTS, partId) ? TRY_ON_PARTS[partId] : null;
  if (!part) return [];
  const H = 100 * ratio;
  // Every kind of part starts in its own spot, so several parts never land in one pile.
  if (part.place === "lip" || part.place === "sill" || part.place === "rear") {
    const curve = part.place === "lip" ? H * 0.03 : 0;
    const [a, b] = { lip: [22, 62], sill: [56, 90], rear: [34, 58] }[part.place];
    const y = H * { lip: 0.8, sill: 0.66, rear: 0.92 }[part.place];
    const tall = ((b - a) * part.h * 0.8) / part.w;
    return [{ kind: "long", pts: [[a, y], [(a + b) / 2, y + curve], [b, y]], u: [0, 0.5, 1], rise: [tall, tall], size: 1 }];
  }
  const [cx, cy, w] = { mirror: [40, 0.38, 13], louver: [74, 0.3, 11], handle: [64, 0.48, 10] }[part.place];
  return [{ kind: "box", cx, cy: H * cy, w, h: (w * part.h) / part.w, rot: 0, flip: false }];
}

/** Mirrored copy on the other side of the photo. */
export function otherSide(shape) {
  if (shape.kind === "box") return { ...shape, cx: 100 - shape.cx, rot: -shape.rot, flip: !shape.flip };
  return { ...shape, pts: shape.pts.map(([x, y]) => [100 - x, y]) };
}

/** Turn the part around where it is. */
export function flipShape(shape) {
  if (shape.kind === "box") return { ...shape, flip: !shape.flip };
  const xs = shape.pts.map((p) => p[0]);
  const sum = Math.min(...xs) + Math.max(...xs);
  return { ...shape, pts: shape.pts.map(([x, y]) => [sum - x, y]) };
}

export function moveShape(shape, dx, dy) {
  if (shape.kind === "box") return { ...shape, cx: shape.cx + dx, cy: shape.cy + dy };
  return { ...shape, pts: shape.pts.map(([x, y]) => [x + dx, y + dy]) };
}

/** Bigger or smaller. Long parts only get taller: their length follows the dots. */
export function resizeShape(shape, by) {
  if (shape.kind === "box") {
    const k = Math.min(60 / shape.w, Math.max(2 / shape.w, by));
    return { ...shape, w: shape.w * k, h: shape.h * k };
  }
  return { ...shape, size: Math.min(3, Math.max(0.35, shape.size * by)) };
}

/** Dots the shopper can drag: [x, y]. Box parts have one, at the corner, for size and turn. */
export function dotsOf(shape) {
  if (shape.kind === "long") return shape.pts;
  const a = rad(shape.rot);
  const [x, y] = [shape.w / 2, shape.h / 2];
  return [[shape.cx + x * Math.cos(a) - y * Math.sin(a), shape.cy + x * Math.sin(a) + y * Math.cos(a)]];
}

export function moveDot(shape, i, x, y) {
  if (shape.kind === "long") {
    const pts = shape.pts.map((p) => [...p]);
    // Keep the dots in order, or the part would fold over itself.
    const dir = Math.sign(pts[pts.length - 1][0] - pts[0][0]) || 1;
    let nx = x;
    if (i > 0) nx = dir * Math.max(dir * nx, dir * pts[i - 1][0] + 2);
    if (i < pts.length - 1) nx = dir * Math.min(dir * nx, dir * pts[i + 1][0] - 2);
    pts[i] = [nx, y];
    return { ...shape, pts };
  }
  const start = Math.atan2(shape.h / 2, shape.w / 2);
  const now = Math.atan2(y - shape.cy, x - shape.cx);
  const k = Math.hypot(x - shape.cx, y - shape.cy) / Math.hypot(shape.w / 2, shape.h / 2);
  const next = resizeShape(shape, k);
  return { ...next, rot: ((now - start) * 180) / Math.PI };
}

/** Is this point (percent of width) on the part? slack: extra room for fingers. */
export function hits(shape, x, y, slack = 1.5) {
  if (shape.kind === "box") {
    const a = rad(-shape.rot);
    const dx = x - shape.cx;
    const dy = y - shape.cy;
    return (
      Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= shape.w / 2 + slack &&
      Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= shape.h / 2 + slack
    );
  }
  for (let i = 0; i < shape.pts.length - 1; i++) {
    const [ax, ay] = shape.pts[i];
    const [bx, by] = shape.pts[i + 1];
    if (x < Math.min(ax, bx) - slack || x > Math.max(ax, bx) + slack) continue;
    const k = Math.min(1, Math.max(0, (x - ax) / (bx - ax || 1)));
    const line = ay + (by - ay) * k;
    if (y <= line + slack && y >= line - Math.max(...shape.rise) * shape.size - slack) return true;
  }
  return false;
}

/** Draw one shape. q = picture width in pixels / 100. drop 1…0: the part floats down onto the car. */
export function drawShape(ctx, img, shape, q, drop = 0) {
  ctx.save();
  if (drop > 0) {
    ctx.globalAlpha = 1 - drop * 0.75;
    ctx.translate(0, -drop * 9 * q);
  }
  if (shape.kind === "long") {
    const path = shape.pts.map(([x, y], i) => [shape.u[i], x * q, y * q]);
    drawBent(ctx, img, path, shape.rise.map((r) => r * shape.size * q));
  } else {
    ctx.translate(shape.cx * q, shape.cy * q);
    ctx.rotate(rad(shape.rot));
    if (shape.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, (-shape.w / 2) * q, (-shape.h / 2) * q, shape.w * q, shape.h * q);
  }
  ctx.restore();
}
