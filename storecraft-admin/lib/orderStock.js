/**
 * Stock goes back when an order is cancelled before it reaches the courier (owner, 21 Dec 2026).
 * Returned parcels are left alone: the owner checks the item and adds stock by hand.
 *
 * New orders carry `stockMoves` (exactly what checkout or a walk-in sale took). Older orders are
 * worked out from their items; products with options are skipped and named in the order history.
 */
import mongoose from "mongoose";
import Product from "@/lib/models/Product.model";
import { syncStockAlertForProduct } from "@/lib/productMutations";

/** Statuses where the parcel has not gone to the courier yet. */
export const PRE_COURIER_STATUSES = new Set(["pending", "confirmed", "processing", "packed"]);

const isId = (v) => mongoose.Types.ObjectId.isValid(String(v || ""));

function inventorySourceId(product) {
  const raw = product?.inventorySourceProductId ?? product?.inventorySourceProduct?._id;
  const id = raw ? String(raw._id || raw).trim() : "";
  return id && id !== "undefined" && id !== "null" ? id : null;
}

function cleanMoves(list) {
  return (Array.isArray(list) ? list : [])
    .map((m) => ({
      type: String(m?.type || ""),
      pid: String(m?.pid || ""),
      oid: m?.oid ? String(m.oid) : "",
      qty: Math.max(0, Math.round(Number(m?.qty) || 0)),
      name: String(m?.name || ""),
    }))
    .filter((m) => ["base", "variant", "combo"].includes(m.type) && isId(m.pid) && m.qty > 0)
    .filter((m) => m.type === "base" || isId(m.oid));
}

/** What this order took from stock: the saved record, else worked out from plain-product items. */
export async function stockMovesForOrder(order) {
  const saved = cleanMoves(order?.stockMoves);
  if (saved.length) return { moves: saved, skipped: [] };

  const moves = [];
  const skipped = [];
  for (const it of order?.items || []) {
    const pid = String(it?.productId || "");
    const qty = Math.max(0, Math.round(Number(it?.quantity) || 0));
    if (!isId(pid) || !qty) continue;
    const p = await Product.findById(pid)
      .select("name inventory variants variationCombinations inventorySourceProductId")
      .lean();
    if (!p) continue;
    const name = String(it?.name || p.name || "");
    const vid = String(it?.variantId || "");
    const variant = vid ? (p.variants || []).find((v) => String(v?._id) === vid) : null;
    if (variant) {
      if (variant.trackStock !== false) moves.push({ type: "variant", pid, oid: vid, qty, name });
      continue;
    }
    const hasOptionStock =
      (p.variants || []).length > 0 ||
      (p.variationCombinations || []).some((c) => c && c.stock !== "" && c.stock != null && Number.isFinite(Number(c.stock)));
    if (hasOptionStock) {
      skipped.push(name);
      continue;
    }
    if (p.inventory?.trackInventory === false) continue;
    moves.push({ type: "base", pid: inventorySourceId(p) || pid, qty, name });
  }
  return { moves, skipped };
}

async function applyMoves(moves, sign) {
  const done = [];
  const short = [];
  for (const m of moves) {
    const inc = sign * m.qty;
    let r;
    if (m.type === "base") {
      const filter = { _id: m.pid, ...(sign < 0 ? { "inventory.quantity": { $gte: m.qty } } : {}) };
      r = await Product.updateOne(filter, { $inc: { "inventory.quantity": inc } });
    } else {
      const field = m.type === "variant" ? "variants" : "variationCombinations";
      const el = { "el._id": new mongoose.Types.ObjectId(m.oid), ...(sign < 0 ? { "el.stock": { $gte: m.qty } } : {}) };
      // Raw write: option rows may be stored in an older layout than the current model knows.
      r = await Product.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(m.pid) },
        { $inc: { [`${field}.$[el].stock`]: inc } },
        { arrayFilters: [el] }
      );
    }
    if (r?.modifiedCount) done.push(m);
    else short.push(m);
  }
  const basePids = [...new Set(done.filter((m) => m.type === "base").map((m) => m.pid))];
  if (basePids.length) {
    const stocked = await Product.find({ _id: { $in: basePids } }).select("name sku inventory").lean();
    await Promise.all(stocked.map((p) => syncStockAlertForProduct(p).catch(() => {})));
  }
  return { done, short };
}

const line = (list) => list.map((m) => `${m.qty} × ${m.name || "item"}`).join(", ");

function note(order, title, description) {
  if (!Array.isArray(order.timeline)) order.timeline = [];
  order.timeline.push({ status: "stock", title, description, timestamp: new Date(), by: "admin" });
  order.markModified?.("timeline");
}

/**
 * Call after order.orderStatus has been set (before save). Puts stock back when an order is
 * cancelled before the courier, and takes it again if a cancelled order is reopened.
 */
export async function applyCancelStock(order, prevStatus, nextStatus) {
  const prev = String(prevStatus || "").toLowerCase();
  const next = String(nextStatus || "").toLowerCase();
  if (prev === next) return { changed: false };

  if (next === "cancelled" && PRE_COURIER_STATUSES.has(prev) && !order.stockRestoredAt) {
    const { moves, skipped } = await stockMovesForOrder(order);
    const { done } = moves.length ? await applyMoves(moves, +1) : { done: [] };
    order.stockRestoredAt = new Date();
    order.stockRestoredMoves = done;
    order.markModified?.("stockRestoredMoves");
    if (done.length) note(order, "Stock returned", `Put back: ${line(done)}`);
    if (skipped.length) {
      note(order, "Stock not returned automatically", `Has options, adjust by hand: ${skipped.join(", ")}`);
    }
    return { changed: true, restored: done, skipped };
  }

  if (prev === "cancelled" && next !== "cancelled" && order.stockRestoredAt) {
    const moves = cleanMoves(order.stockRestoredMoves);
    const { done, short } = moves.length ? await applyMoves(moves, -1) : { done: [], short: [] };
    order.stockRestoredAt = null;
    order.stockRestoredMoves = [];
    order.markModified?.("stockRestoredMoves");
    if (done.length) note(order, "Stock taken again", `Order reopened: ${line(done)}`);
    if (short.length) note(order, "Not enough stock to take again", `Check stock for: ${line(short)}`);
    return { changed: true, retaken: done, short };
  }

  return { changed: false };
}
