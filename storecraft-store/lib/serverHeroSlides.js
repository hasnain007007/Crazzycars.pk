/**
 * Live prices for the homepage banner products (lib/heroSlides.js).
 * The homepage is rebuilt every 10 minutes (revalidate in app/page.jsx), so a price change shows soon.
 * A product that is hidden, drafted or gone is left out of the banner.
 */
import { dbConnect } from "@/lib/db";
import Product from "@/lib/models/Product.model";
import { WEBSITE_PRODUCT_FILTER } from "@/lib/productVisibility";
import { PRODUCT_CARD_SELECT } from "@/lib/serverProductFetch";
import { getProductCardPrices } from "@/lib/productCardShape";
import { HERO_PRODUCTS } from "@/lib/heroSlides";

/** @returns {Promise<Record<string, { price: number, regular: number }>>} slug → prices */
export async function fetchHeroProducts() {
  try {
    await dbConnect();
    const docs = await Product.find({ ...WEBSITE_PRODUCT_FILTER, slug: { $in: HERO_PRODUCTS.map((p) => p.slug) } })
      .select(PRODUCT_CARD_SELECT)
      .lean();
    const out = {};
    for (const d of docs) {
      const { sale, regular, onSale } = getProductCardPrices(d);
      if (sale > 0) out[d.slug] = { price: sale, regular: onSale ? regular : 0 };
    }
    return out;
  } catch (err) {
    console.error("[homepage] banner prices:", err?.message || err);
    return {};
  }
}
