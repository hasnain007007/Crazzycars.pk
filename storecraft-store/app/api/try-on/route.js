/**
 * GET /api/try-on?car=<vehicle-slug>
 * Parts the shopper can see on this car: the same products as /cars/[slug] plus the universal ones,
 * but only those we have a cut-out picture for (lib/tryOn/parts.js).
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import Product from "@/lib/models/Product.model";
import { activeProductStatusFilter } from "@/lib/productVehicleQuery";
import { loadProductsForVehicle, loadVehicleBySlug } from "@/lib/vehiclePageData";
import { serializeStoreProductSummary } from "@/lib/storeSerialize";
import { tryOnPartFor } from "@/lib/tryOn/parts";
import { TRY_ON_PUBLIC } from "@/lib/tryOn/public.mjs";

const SLUG_RE = /^[a-z0-9-]{1,160}$/;

export async function GET(request) {
  if (!TRY_ON_PUBLIC) return NextResponse.json({ products: [] }, { status: 404 });
  const slug = String(new URL(request.url).searchParams.get("car") || "").trim().toLowerCase();
  if (!SLUG_RE.test(slug)) return NextResponse.json({ products: [] }, { status: 400 });
  try {
    await dbConnect();
    const vehicle = await loadVehicleBySlug(slug);
    if (!vehicle) return NextResponse.json({ products: [] }, { status: 404 });
    const [own, universal] = await Promise.all([
      loadProductsForVehicle(vehicle, { limit: 500 }),
      Product.find({
        ...activeProductStatusFilter(),
        $or: [{ isUniversal: true }, { "vehicleCompatibility.fitmentType": "universal" }],
      })
        .select("name slug")
        .lean(),
    ]);
    const ids = [...own, ...universal].filter(tryOnPartFor).map((p) => p._id);
    const ownIds = new Set(own.map((p) => String(p._id)));
    const rows = await Product.find({ ...activeProductStatusFilter(), _id: { $in: ids } })
      .select(
        "name slug media pricing inventory categories codEnabled isBulky advancePercentRequired simpleVariations variationCombinations variations variationTypes variants"
      )
      .lean();
    const products = rows
      .map((row) => {
        const p = serializeStoreProductSummary(row, { leanCard: true, maxImages: 1 });
        return {
          id: p.id,
          slug: p.slug,
          name: p.name,
          image: p.image || "",
          price: p.price,
          inStock: p.inStock,
          requiresOptions: p.requiresOptions,
          codEnabled: p.codEnabled,
          isBulky: p.isBulky,
          advancePercentRequired: Math.min(100, Math.max(0, Number(row.advancePercentRequired) || 0)),
          universal: !ownIds.has(String(row._id)),
          part: tryOnPartFor(row),
        };
      })
      // Made for this car first, then in stock, then cheapest.
      .sort((a, b) => a.universal - b.universal || b.inStock - a.inStock || a.price - b.price);
    return NextResponse.json({ products }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600" } });
  } catch (err) {
    console.error("[api/try-on]", err?.message || err);
    return NextResponse.json({ products: [] }, { status: 500 });
  }
}
