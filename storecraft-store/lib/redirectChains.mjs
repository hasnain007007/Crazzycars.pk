/**
 * Collapse redirect chains: when a static redirect's destination is itself the source of
 * another static redirect, point it straight at the final page (one hop, not two).
 * Rules with params / patterns (":slug", "(...)") or `has` conditions are left as-is.
 * Keep free of `@/` imports — used from next.config.mjs.
 */
const isStatic = (s) => typeof s === "string" && !s.includes(":") && !s.includes("(") && !s.includes("*");
const key = (p) => String(p || "").replace(/\/+$/, "").toLowerCase() || "/";

export function collapseRedirectChains(list) {
  const map = new Map();
  for (const r of list) {
    if (isStatic(r.source) && !r.has && !r.missing && isStatic(r.destination) && r.destination.startsWith("/")) {
      if (!map.has(key(r.source))) map.set(key(r.source), r);
    }
  }
  return list.map((r) => {
    if (!map.has(key(r.source)) || map.get(key(r.source)) !== r) return r;
    let dest = r.destination;
    let permanent = r.permanent !== false;
    const seen = new Set([key(r.source)]);
    for (let i = 0; i < 5; i++) {
      const next = map.get(key(dest));
      if (!next || seen.has(key(dest))) break;
      seen.add(key(dest));
      permanent = permanent && next.permanent !== false;
      dest = next.destination;
    }
    if (dest === r.destination) return r;
    return { ...r, destination: dest, permanent };
  });
}
