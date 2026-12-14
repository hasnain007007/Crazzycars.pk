/**
 * Mobile wishlist CRUD.
 * GET  — list
 * PUT  — replace
 * POST — add one
 * DELETE — ?productId=
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import Customer from "@/lib/models/Customer.model";
import { requireMobileAuth } from "@/lib/mobile/auth";
import { mobileError } from "@/lib/mobile/response";

export const dynamic = "force-dynamic";

function serialize(list) {
  return (list || []).map((w) => ({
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

async function loadCustomer(authCtx) {
  await dbConnect();
  return Customer.findById(authCtx.customer._id);
}

export async function GET(request) {
  let authCtx;
  try {
    authCtx = await requireMobileAuth(request);
  } catch (err) {
    return mobileError(err.code || "UNAUTHORIZED", err.message, { status: err.statusCode || 401 });
  }
  const customer = await loadCustomer(authCtx);
  if (!customer) return mobileError("NOT_FOUND", "Customer not found.", { status: 404 });
  return NextResponse.json({ wishlist: serialize(customer.wishlist) });
}

export async function PUT(request) {
  let authCtx;
  try {
    authCtx = await requireMobileAuth(request);
  } catch (err) {
    return mobileError(err.code || "UNAUTHORIZED", err.message, { status: err.statusCode || 401 });
  }
  const body = await request.json().catch(() => ({}));
  const items = Array.isArray(body.wishlist) ? body.wishlist : Array.isArray(body.items) ? body.items : [];
  const customer = await loadCustomer(authCtx);
  if (!customer) return mobileError("NOT_FOUND", "Customer not found.", { status: 404 });
  const byId = new Map();
  for (const raw of items) {
    const item = normalizeItem(raw);
    if (item) byId.set(item.productId, item);
  }
  customer.wishlist = [...byId.values()].slice(0, 200);
  customer.markModified("wishlist");
  await customer.save();
  return NextResponse.json({ wishlist: serialize(customer.wishlist) });
}

export async function POST(request) {
  let authCtx;
  try {
    authCtx = await requireMobileAuth(request);
  } catch (err) {
    return mobileError(err.code || "UNAUTHORIZED", err.message, { status: err.statusCode || 401 });
  }
  const body = await request.json().catch(() => ({}));
  const item = normalizeItem(body);
  if (!item) return mobileError("VALIDATION_ERROR", "productId required", { status: 400 });
  const customer = await loadCustomer(authCtx);
  if (!customer) return mobileError("NOT_FOUND", "Customer not found.", { status: 404 });
  if (!Array.isArray(customer.wishlist)) customer.wishlist = [];
  customer.wishlist = customer.wishlist.filter((w) => String(w.productId) !== item.productId);
  customer.wishlist.unshift(item);
  customer.wishlist = customer.wishlist.slice(0, 200);
  customer.markModified("wishlist");
  await customer.save();
  return NextResponse.json({ wishlist: serialize(customer.wishlist) });
}

export async function DELETE(request) {
  let authCtx;
  try {
    authCtx = await requireMobileAuth(request);
  } catch (err) {
    return mobileError(err.code || "UNAUTHORIZED", err.message, { status: err.statusCode || 401 });
  }
  const productId = String(new URL(request.url).searchParams.get("productId") || "").trim();
  if (!productId) return mobileError("VALIDATION_ERROR", "productId required", { status: 400 });
  const customer = await loadCustomer(authCtx);
  if (!customer) return mobileError("NOT_FOUND", "Customer not found.", { status: 404 });
  customer.wishlist = (customer.wishlist || []).filter((w) => String(w.productId) !== productId);
  customer.markModified("wishlist");
  await customer.save();
  return NextResponse.json({ wishlist: serialize(customer.wishlist) });
}
