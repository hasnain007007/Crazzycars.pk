/**
 * Fix internal links inside stored rich text (product descriptions, blog posts, category
 * and CMS copy) at render time, so old content never sends visitors through a redirect
 * chain or to a 404:
 *   - aliases / merged categories / deleted pages / renamed car + blog slugs → live URL
 *   - car hubs that 404 (no products) and unpublished blog posts → link removed, text kept
 *
 * Pure module (no DB, no `@/` imports): the live car-hub / blog sets are pushed in by
 * lib/liveLinkTargetsServer.js from the server layout. Until they are loaded only the
 * static rules apply.
 */
import { rewriteStorePath } from "./legacyHandleMaps.mjs";
import { resolveDeletedPath } from "./deletedUrlRedirects.mjs";
import { resolveOldBlogNewsPath } from "./oldBlogNewsRedirects.mjs";
import { VEHICLE_SLUGS_MUST_404, resolveVehicleSlugRedirect } from "./vehicleSlugRedirects.mjs";

const SITE_HOSTS = new Set(["crazzycars.pk", "www.crazzycars.pk"]);

/** @type {{ cars: Set<string> | null, blogs: Set<string> | null }} */
const live = { cars: null, blogs: null };

export function setLiveLinkTargets({ cars, blogs } = {}) {
  if (cars instanceof Set) live.cars = cars;
  if (blogs instanceof Set) live.blogs = blogs;
}

function splitInternal(href) {
  const raw = String(href || "").trim();
  if (!raw) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const u = new URL(raw);
    if ((u.protocol === "https:" || u.protocol === "http:") && SITE_HOSTS.has(u.hostname)) {
      return `${u.pathname}${u.search}${u.hash}`;
    }
  } catch {
    /* not a URL */
  }
  return null;
}

function moveOnce(path) {
  return (
    resolveVehicleSlugRedirect(path) ||
    resolveOldBlogNewsPath?.(path) ||
    resolveDeletedPath(path) ||
    null
  );
}

/**
 * @param {string} href
 * @returns {string | null} live href, or null when the link should be removed
 */
export function fixInternalHref(href) {
  const internal = splitInternal(href);
  if (internal == null) return href;
  const m = internal.match(/^([^?#]*)(.*)$/);
  let path = m[1].replace(/\/+$/, "") || "/";
  const tail = m[2] || "";
  if (/^\/(api|_next|media)\//.test(path)) return href;

  path = rewriteStorePath(path) || path;
  for (let i = 0; i < 4; i++) {
    const next = moveOnce(path);
    if (!next || next === path) break;
    path = next.replace(/\/+$/, "") || "/";
  }

  if (VEHICLE_SLUGS_MUST_404.includes(path)) return null;
  const car = path.match(/^\/cars\/([^/]+)$/);
  if (car && live.cars && !live.cars.has(car[1])) return null;
  const blog = path.match(/^\/blogs\/([^/]+)$/);
  if (blog && live.blogs && !live.blogs.has(blog[1])) return null;

  return `${path}${tail}`;
}

/** sanitize-html transform for <a>: fix the href, or turn a dead link into plain text. */
export function transformContentLink(tagName, attribs) {
  const fixed = fixInternalHref(attribs?.href);
  if (fixed === null) return { tagName: "span", attribs: {} };
  return { tagName: "a", attribs: { ...attribs, href: fixed, rel: "noopener noreferrer" } };
}
