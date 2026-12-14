/**
 * Stock alert sync after product inventory changes (storefront checkout path).
 */
import StockAlert from "@/lib/models/StockAlert.model";

/**
 * @param {import("mongoose").Document | object} product — Product with inventory
 */
export async function syncStockAlertForProduct(product) {
  const id = product._id;
  const track = product.inventory?.trackInventory !== false;
  const q = Number(product.inventory?.quantity) || 0;
  const th = Number(product.inventory?.lowStockThreshold ?? 5);

  if (!track || q > th) {
    await StockAlert.updateMany(
      { product: id, resolved: false },
      { $set: { resolved: true, status: "restocked" } }
    );
    return;
  }

  const prior = await StockAlert.findOne({ product: id, resolved: false })
    .select("lowStockEmailedAt")
    .lean();
  const alreadyEmailed = Boolean(prior?.lowStockEmailedAt);

  const alert = await StockAlert.findOneAndUpdate(
    { product: id, resolved: false },
    {
      $set: {
        quantity: q,
        threshold: th,
        resolved: false,
        status: "active",
      },
      $setOnInsert: { product: id },
    },
    { upsert: true, new: true }
  );

  if (!alreadyEmailed && alert?._id) {
    try {
      const { sendAdminLowStockNotification } = await import("@/lib/email");
      const sent = await sendAdminLowStockNotification(product, { quantity: q, threshold: th });
      if (sent?.success && !sent?.skipped) {
        await StockAlert.updateOne(
          { _id: alert._id },
          { $set: { lowStockEmailedAt: new Date() } }
        );
      }
    } catch (e) {
      console.error("[stock] low-stock email:", e?.message || e);
    }
  }
}