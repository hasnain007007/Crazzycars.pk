/**
 * The products on an order that can be reviewed. Order lines store the product as `productId`
 * (older orders: `product`); manual orders may only have the name, so those are matched by exact
 * name. Products that no longer exist are left out, because a review could not be saved for them.
 */
import mongoose from "mongoose";
import Product from "@/lib/models/Product.model";

export async function orderReviewProducts(order) {
  const lines = (order?.items || []).map((it) => ({
    productId: String(it.productId || it.product || "").trim(),
    slug: String(it.slug || it.productSlug || "").trim(),
    name: String(it.name || it.title || "").trim(),
    image: String(it.image || "").trim(),
  }));
  const ids = lines.map((l) => l.productId).filter((v) => mongoose.Types.ObjectId.isValid(v));
  const slugs = lines.map((l) => l.slug).filter(Boolean);
  const unlinkedNames = lines.filter((l) => !l.productId && !l.slug && l.name).map((l) => l.name);
  const $or = [
    ...(ids.length ? [{ _id: { $in: ids } }] : []),
    ...(slugs.length ? [{ slug: { $in: slugs } }] : []),
    ...(unlinkedNames.length ? [{ name: { $in: unlinkedNames } }] : []),
  ];
  if (!$or.length) return [];
  const catalogue = await Product.find({ $or }).select("_id name slug media.images").lean();
  const byId = new Map(catalogue.map((p) => [String(p._id), p]));
  const bySlug = new Map(catalogue.map((p) => [String(p.slug || ""), p]));
  const byName = new Map(catalogue.map((p) => [String(p.name || "").trim().toLowerCase(), p]));

  const seen = new Set();
  const products = [];
  for (const l of lines) {
    const hit =
      byId.get(l.productId) ||
      (l.slug ? bySlug.get(l.slug) : null) ||
      (!l.productId && !l.slug ? byName.get(l.name.toLowerCase()) : null);
    if (!hit || seen.has(String(hit._id))) continue;
    seen.add(String(hit._id));
    const first = hit.media?.images?.[0];
    products.push({
      productId: String(hit._id),
      slug: String(hit.slug || ""),
      name: l.name || String(hit.name || "Product"),
      image: l.image || String(first?.url || (typeof first === "string" ? first : "") || ""),
    });
  }
  return products;
}
