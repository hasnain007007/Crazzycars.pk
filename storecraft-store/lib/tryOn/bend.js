/**
 * Puts a photo of a part on a photo of a car.
 * Long parts (splitters, skirts, lips) are stored straight and bent along a line on the car:
 * a path of points [u, x, y], u = 0..1 along the part, x and y in picture pixels.
 */

/** Smooth value between points, without overshoot (monotone cubic). */
export function smoothLine(points, axis) {
  const n = points.length;
  const u = points.map((p) => p[0]);
  const v = points.map((p) => p[axis]);
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (u[i + 1] - u[i]));
  const m = v.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  return (t) => {
    let i = 0;
    while (i < n - 2 && t > u[i + 1]) i++;
    const h = u[i + 1] - u[i];
    const k = Math.min(1, Math.max(0, (t - u[i]) / h));
    const k2 = k * k;
    const k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * v[i] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * v[i + 1] + (k3 - k2) * h * m[i + 1];
  };
}

/** Draws a straight part along the path. rise: how tall the part stands, at its start and its end. */
export function drawBent(ctx, img, path, rise) {
  const X = smoothLine(path, 1);
  const Y = smoothLine(path, 2);
  const W = img.naturalWidth || img.width;
  const H = img.naturalHeight || img.height;
  const length = Math.abs(path[path.length - 1][1] - path[0][1]) || 1;
  const steps = Math.min(W, Math.max(60, Math.ceil(length)));
  for (let i = 0; i < steps; i++) {
    const a = i / steps;
    const b = (i + 1) / steps;
    const xa = X(a);
    const xb = X(b);
    const h = rise[0] + (rise[1] - rise[0]) * a;
    // Half a pixel of overlap hides the seams between the slices.
    ctx.drawImage(img, a * W, 0, Math.max(1, W / steps), H, Math.min(xa, xb), Y(a) - h, Math.abs(xb - xa) + 0.5, h);
  }
}
