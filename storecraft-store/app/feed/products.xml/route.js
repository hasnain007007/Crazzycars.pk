import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import Product from "@/lib/models/Product.model";
import { buildMerchantRssXml, productToMerchantItem } from "@/lib/merchantFeed";
import { getSiteUrl } from "@/lib/siteUrl";
import { WEBSITE_PRODUCT_FILTER } from "@/lib/productVisibility";
import { shouldExcludeFromMerchantFeed } from "@/lib/seo/carTierPolicy";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Google Merchant Center–compatible product feed (RSS 2.0 + g: namespace).
 * Links use the request Host so they resolve on the current deployment URL.
 */
export async function GET() {
  try {
    const h = await headers();
    const site = getSiteUrl({ headers: h });

    await dbConnect();
    const products = await Product.find(WEBSITE_PRODUCT_FILTER)
      .select(
        "name slug articleNo ean partNumber condition vendor shortDescription longDescription seo media pricing inventory categories tags primaryCategorySlug primaryCarSlug updatedAt variationCombinations codEnabled isBulky inventorySourceProductId onCarPreviews compatibleVehicles compatibleCars vehicleCompatibility"
      )
      .populate("categories", "name slug")
      .sort({ updatedAt: -1 })
      .lean();

    // Per-product shipping (standard / bulky / body-kit) — do not blanket-override with standardFeePKR
    // Task 12: drop tier 3; keep tier 2 only when a real photo exists.
    const items = (products || [])
      .filter((p) => !shouldExcludeFromMerchantFeed(p))
      .map((p) => productToMerchantItem(p, { siteUrl: site }))
      .filter((it) => it.id && it.title && it.link && it.image_link);

    const xml = buildMerchantRssXml(items, {
      title: "CrazzyCars.pk Products",
      link: site,
      description: "Active car accessories and auto parts catalog — CrazzyCars.pk",
    });

    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600",
      },
    });
  } catch (e) {
    console.error("product feed error:", e);
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Error</title><description>${String(e.message || "Feed failed").replace(/[<>&]/g, "")}</description></channel></rss>`,
      {
        status: 500,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
