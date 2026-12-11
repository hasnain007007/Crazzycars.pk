/**
 * Keep only /cars/{slug} links whose car page actually renders.
 *
 * A car page 404s when its vehicle is missing/inactive or when no product survives the
 * hub's own filters (app/cars/[slug]/page.jsx). Product pages linked to such hubs from
 * "Related vehicle hubs", "More for …" and the fitment table: 129 product pages carried
 * 29 broken /cars/* links (10 Dec 2026 audit), and Search Console listed them as 404s.
 *
 * Uses the same checks as the car page. Results are cached per slug for 10 minutes so a
 * product page render costs at most one lookup per car.
 */
import { loadProductsForVehicle, loadVehicleBySlug } from "@/lib/vehiclePageData";
import { resolveDeletedPath } from "@/lib/deletedUrlRedirects.mjs";
import { resolveVehicleSlugRedirect } from "@/lib/vehicleSlugRedirects.mjs";

const TTL_MS = 10 * 60 * 1000;
const cache = new Map(); // slug -> { at, href }  (href "" = no live page)

async function liveHrefFor(slug, { load = loadVehicleBySlug, products = loadProductsForVehicle } = {}) {
  const path = `/cars/${slug}`;
  const moved = resolveDeletedPath(path) || resolveVehicleSlugRedirect(path);
  if (moved) return String(moved).split("?")[0];
  const vehicle = await load(slug);
  if (!vehicle) return "";
  const kept = await products(vehicle, { limit: 500 });
  if (!kept.length) return "";
  return `/cars/${vehicle.slug || slug}`;
}

/**
 * @param {{ slug?: string, href?: string }[]} links from resolveProductCarLinks
 * @param {{ load?: Function, products?: Function, now?: () => number }} [deps] test seams
 */
export async function filterLiveCarLinks(links, deps = {}) {
  const now = deps.now || Date.now;
  const out = [];
  for (const link of Array.isArray(links) ? links : []) {
    const slug = String(link?.slug || "").trim();
    if (!slug) continue;
    let hit = cache.get(slug);
    if (!hit || now() - hit.at > TTL_MS) {
      let href = "";
      try {
        href = await liveHrefFor(slug, deps);
      } catch {
        href = link.href || `/cars/${slug}`; // lookup failed: keep the link rather than hide it
      }
      hit = { at: now(), href };
      cache.set(slug, hit);
    }
    if (hit.href) out.push({ ...link, href: hit.href });
  }
  return out;
}

/** Test helper. */
export function _clearLiveCarLinkCache() {
  cache.clear();
}
