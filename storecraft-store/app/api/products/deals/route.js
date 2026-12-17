import { PRODUCT_CHOICE_SELECT } from "@/lib/productChoiceSelect";
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import Product from "@/lib/models/Product.model";
import { serializeStoreProductSummary } from "@/lib/storeSerialize";
import { buildDealsMongoFilter, discountFraction } from "@/lib/dealsFilter";
import { WEBSITE_SEGMENT_FILTER } from "@/lib/productVisibility";

export async function GET(request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const filter = String(searchParams.get("filter") || "all").toLowerCase();
    const limit = Math.min(500, Math.max(1, Number(searchParams.get("limit") || 500)));
    const query = {
      status: { $regex: /^active$/i },
      ...WEBSITE_SEGMENT_FILTER,
      pricing: { $exists: true },
      ...buildDealsMongoFilter(filter),
    };
    const found = await Product.find(query)
      .select(
        `name slug media.images pricing inventory featured isDeal newArrival categories rating averageRating ratingAverage reviewCount totalReviews numReviews ${PRODUCT_CHOICE_SELECT}`
      )
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(500)
      .populate("categories", "name slug")
      .lean();
    // Biggest discount first, same as the homepage Hot Deals row.
    const rows = found
      .map((row, i) => ({ row, i, d: discountFraction(row) }))
      .sort((a, b) => b.d - a.d || a.i - b.i)
      .slice(0, limit)
      .map((x) => x.row);

    return NextResponse.json(
      {
        success: true,
        products: rows.map((row) =>
          serializeStoreProductSummary(row, { leanCard: true, maxImages: 2 })
        ),
        total: rows.length,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed to load deals." }, { status: 500 });
  }
}
