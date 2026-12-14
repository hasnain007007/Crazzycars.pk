/**
 * Account wishlist — syncs with localStorage client helper when logged in.
 * GET  — list
 * PUT  — replace full list (merge from client)
 * POST — add one item { productId, name, slug, price, image }
 * DELETE — ?productId= remove one
 */
import { NextResponse } from "next/server";
import { getAuthedCustomer } from "@/lib/customerAuthServer";

function serializeWishlist(customer) {
  return (customer.wishlist || []).map((w) => ({
    id: String(w.productId || ""),
    productId: String(w.productId || ""),
    name: w.name || "",
    slug: w.slug || "",
    price: Number(w.price) || 0,
    image: w.image || "",
    addedAt: w.addedAt || null,
  }));
}

function normalizeItem(raw) {
  const productId = String(raw?.productId || raw?.id || "").trim();
  if (!productId) return null;
  return {
    productId,
    name: String(raw?.name || "").trim().slice(0, 200),
    slug: String(raw?.slug || "").trim().slice(0, 200),
    price: Number(raw?.price) || 0,
    image: String(raw?.image || "").trim().slice(0, 500),
    addedAt: raw?.addedAt ? new Date(raw.addedAt) : new Date(),
  };
}

export async function GET(req) {
  try {
    const customer = await getAuthedCustomer(req);
    if (!customer) {
      return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
    }
    return NextResponse.json({ success: true, wishlist: serializeWishlist(customer) });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const customer = await getAuthedCustomer(req);
    if (!customer) {
      return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const items = Array.isArray(body.wishlist) ? body.wishlist : Array.isArray(body.items) ? body.items : [];
    const byId = new Map();
    for (const raw of items) {
      const item = normalizeItem(raw);
      if (!item) continue;
      byId.set(item.productId, item);
    }
    customer.wishlist = [...byId.values()].slice(0, 200);
    customer.markModified("wishlist");
    await customer.save();
    return NextResponse.json({ success: true, wishlist: serializeWishlist(customer) });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const customer = await getAuthedCustomer(req);
    if (!customer) {
      return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const item = normalizeItem(body);
    if (!item) {
      return NextResponse.json({ success: false, error: "productId required" }, { status: 400 });
    }
    if (!Array.isArray(customer.wishlist)) customer.wishlist = [];
    customer.wishlist = customer.wishlist.filter((w) => String(w.productId) !== item.productId);
    customer.wishlist.unshift(item);
    customer.wishlist = customer.wishlist.slice(0, 200);
    customer.markModified("wishlist");
    await customer.save();
    return NextResponse.json({ success: true, wishlist: serializeWishlist(customer) });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const customer = await getAuthedCustomer(req);
    if (!customer) {
      return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const productId = String(searchParams.get("productId") || "").trim();
    if (!productId) {
      return NextResponse.json({ success: false, error: "productId required" }, { status: 400 });
    }
    customer.wishlist = (customer.wishlist || []).filter((w) => String(w.productId) !== productId);
    customer.markModified("wishlist");
    await customer.save();
    return NextResponse.json({ success: true, wishlist: serializeWishlist(customer) });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}
