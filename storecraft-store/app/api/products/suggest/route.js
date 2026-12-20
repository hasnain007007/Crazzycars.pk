import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { effectiveUnitPrice, isSaleCurrentlyActive } from "@/lib/storePricing";
import { searchCatalog } from "@/lib/catalogSearchServer";
import { WEBSITE_PRODUCT_FILTER } from "@/lib/productVisibility";

function lightSerialize(p) {
  const regularPrice = Number(p.pricing?.regularPrice) || 0;
  const salePrice = Number(p.pricing?.salePrice) || 0;
  const isOnSale =
    salePrice > 0 && salePrice < regularPrice && isSaleCurrentlyActive(p.pricing, new Date(), p);
  const price = isOnSale ? salePrice : effectiveUnitPrice(p) || regularPrice;
  const img =
    p?.media?.images?.find((i) => i?.isMain)?.url || p?.media?.images?.[0]?.url || "";
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    image: img,
    price,
    regularPrice,
    salePrice: isOnSale ? salePrice : 0,
  };
}

const SELECT =
  "name slug media.images pricing.regularPrice pricing.salePrice pricing.saleSchedule categories";

/**
 * Fast typeahead endpoint — minimal fields, same matching as the shop page.
 * GET /api/products/suggest?q=corolla&limit=8
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const limit = Math.min(12, Math.max(1, parseInt(searchParams.get("limit"), 10) || 8));

    if (q.length < 2) {
      return NextResponse.json(
        { success: true, products: [], total: 0 },
        {
          headers: {
            "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
          },
        }
      );
    }

    await dbConnect();

    const { rows, total, match, correctedQuery } = await searchCatalog(WEBSITE_PRODUCT_FILTER, q, {
      limit,
      select: SELECT,
      populate: "categories",
    });

    return NextResponse.json(
      {
        success: true,
        products: rows.map(lightSerialize),
        total,
        hasMore: total > rows.length,
        match,
        correctedQuery,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e.message || "Suggest failed." },
      { status: 500 }
    );
  }
}
