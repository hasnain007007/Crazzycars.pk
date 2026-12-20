/**
 * Read one cookie from any request.
 *
 * Next.js requests have `request.cookies`, but checkout wraps the request in a plain `Request`
 * (duplicate-order guard), which only keeps the Cookie header. Reading `request.cookies` there
 * returned nothing, so every web order from 8 to 20 Dec 2026 was saved as "Direct".
 */
export function readRequestCookie(request, name) {
  const viaNext = request?.cookies?.get?.(name)?.value;
  if (viaNext) return viaNext;
  const header = String(request?.headers?.get?.("cookie") || "");
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0 || part.slice(0, eq).trim() !== name) continue;
    const raw = part.slice(eq + 1).trim().replace(/^"|"$/g, "");
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return undefined;
}
