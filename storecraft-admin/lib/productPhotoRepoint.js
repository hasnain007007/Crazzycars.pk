/**
 * Website Check › "Make photos lighter": after a heavy original gets a lighter JPEG beside it,
 * repoint the products that use it. Old files stay on disk, so nothing that still links them breaks.
 */
const mediaPathOf = (u) => String(u || "").replace(/^https?:\/\/[^/]+/i, "").split("?")[0];
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Point every product photo slot that uses `oldUrl` (stored absolute or as /media/...) at the
 * lighter JPEG. Each $set is guarded by the old value, so a slot edited meanwhile is left alone.
 */
export async function pointProductsAtLighter(Product, oldUrl, newUrl) {
  const oldRel = mediaPathOf(oldUrl);
  const newRel = mediaPathOf(newUrl);
  if (!/^\/media\/products\//i.test(oldRel) || !/\.jpg$/i.test(newRel) || oldRel === newRel) return 0;
  const re = new RegExp(`${escapeRe(oldRel)}(\\?.*)?$`);
  const docs = await Product.find({ $or: [{ "media.images.url": re }, { "variationCombinations.image": re }] })
    .select("media.images.url variationCombinations.image")
    .lean();
  let updated = 0;
  for (const d of docs) {
    const filter = { _id: d._id };
    const set = {};
    (d.media?.images || []).forEach((im, i) => {
      const u = String(im?.url || "");
      if (!re.test(u)) return;
      filter[`media.images.${i}.url`] = u;
      set[`media.images.${i}.url`] = u.split("?")[0].replace(oldRel, newRel);
    });
    (d.variationCombinations || []).forEach((c, i) => {
      const u = String(c?.image || "");
      if (!re.test(u)) return;
      filter[`variationCombinations.${i}.image`] = u;
      set[`variationCombinations.${i}.image`] = u.split("?")[0].replace(oldRel, newRel);
    });
    if (!Object.keys(set).length) continue;
    const res = await Product.updateOne(filter, { $set: set });
    updated += res.modifiedCount || 0;
  }
  return updated;
}
