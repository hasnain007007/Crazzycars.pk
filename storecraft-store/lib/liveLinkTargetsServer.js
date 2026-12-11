/**
 * Loads which car hubs and blog posts are live, for lib/contentLinks.mjs. Cached in
 * memory for 10 minutes; a failed refresh keeps the last good sets.
 *
 * Car hub rule mirrors sitemap-cars / app/cars/[slug]: active vehicle with ≥1 product
 * that survives loadProductsForVehicle (title-model filtering can empty a hub → 404).
 */
import Vehicle from "@/lib/models/Vehicle.model";
import BlogPost from "@/lib/models/BlogPost.model";
import { dbConnect } from "@/lib/db";
import { loadProductsForVehicle, vehicleSlugsWithStorefrontProducts } from "@/lib/vehiclePageData";
import { setLiveLinkTargets } from "@/lib/contentLinks.mjs";

const TTL_MS = 10 * 60 * 1000;
let loadedAt = 0;
let inflight = null;
let everLoaded = false;

async function loadSets() {
  await dbConnect();
  const [withProducts, vehicles, blogs] = await Promise.all([
    vehicleSlugsWithStorefrontProducts(),
    Vehicle.find({ isActive: { $ne: false } }).lean(), // full doc: loadProductsForVehicle needs fitment fields
    BlogPost.find({ status: "published" }).select("slug").lean(),
  ]);
  const candidates = vehicles.filter((v) => v.slug && withProducts.has(String(v.slug)));
  const flags = await Promise.all(
    candidates.map(async (v) => {
      try {
        return (await loadProductsForVehicle(v, { limit: 500 })).length > 0; // same as hub page
      } catch {
        return true; // unsure → keep the link rather than strip a live page
      }
    })
  );
  const cars = new Set(candidates.filter((_, i) => flags[i]).map((v) => String(v.slug)));
  const blogSet = new Set(blogs.map((b) => String(b.slug || "")).filter(Boolean));
  return { cars, blogs: blogSet };
}

/** Make sure the live sets are loaded (and refreshed every 10 minutes). Never throws. */
export async function ensureLiveLinkTargets() {
  if (Date.now() - loadedAt < TTL_MS) return;
  if (!inflight) {
    inflight = loadSets()
      .then((sets) => {
        // Guard against an empty DB answer wiping every car / blog link.
        if (sets.cars.size) setLiveLinkTargets({ cars: sets.cars });
        if (sets.blogs.size) setLiveLinkTargets({ blogs: sets.blogs });
        loadedAt = Date.now();
        everLoaded = true;
      })
      .catch((err) => {
        console.error("[liveLinkTargets]", err?.message || err);
        loadedAt = Date.now() - TTL_MS + 60 * 1000; // retry in a minute
        everLoaded = true; // don't block renders on a failing DB; static rules still apply
      })
      .finally(() => {
        inflight = null;
      });
  }
  // First load: wait so the render uses real data. Later refreshes run in the
  // background (stale-while-revalidate) so no page waits on the ~60 hub checks.
  if (!everLoaded) await inflight;
}
