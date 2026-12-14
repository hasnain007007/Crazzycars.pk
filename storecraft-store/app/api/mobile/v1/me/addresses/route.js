/**
 * Mobile address book.
 * GET  — list
 * POST — create
 */
import { NextResponse } from "next/server";
import {
  normalizeAddressInput,
  serializeAddress,
  toLegacySingularAddress,
  validateAddress,
} from "@/lib/addressBook";
import { dbConnect } from "@/lib/db";
import Customer from "@/lib/models/Customer.model";
import { requireMobileAuth } from "@/lib/mobile/auth";
import { mobileError } from "@/lib/mobile/response";

export const dynamic = "force-dynamic";

function listAddresses(customer) {
  return (customer.addresses || []).map(serializeAddress).filter(Boolean);
}

function syncLegacyAddress(customer) {
  const def = (customer.addresses || []).find((a) => a.isDefault) || customer.addresses?.[0];
  if (def) customer.address = toLegacySingularAddress(def);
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
  return NextResponse.json({ addresses: listAddresses(customer) });
}

export async function POST(request) {
  let authCtx;
  try {
    authCtx = await requireMobileAuth(request);
  } catch (err) {
    return mobileError(err.code || "UNAUTHORIZED", err.message, { status: err.statusCode || 401 });
  }
  const body = await request.json().catch(() => ({}));
  const addr = normalizeAddressInput(body);
  const errors = validateAddress(addr);
  if (Object.keys(errors).length) {
    return mobileError("VALIDATION_ERROR", Object.values(errors)[0], { status: 400, errors });
  }
  const customer = await loadCustomer(authCtx);
  if (!customer) return mobileError("NOT_FOUND", "Customer not found.", { status: 404 });
  if (!Array.isArray(customer.addresses)) customer.addresses = [];
  if (!customer.addresses.length) addr.isDefault = true;
  if (addr.isDefault) {
    customer.addresses.forEach((a) => {
      a.isDefault = false;
    });
  }
  customer.addresses.push(addr);
  syncLegacyAddress(customer);
  customer.markModified("addresses");
  await customer.save();
  return NextResponse.json({
    addresses: listAddresses(customer),
    address: serializeAddress(customer.addresses[customer.addresses.length - 1]),
  });
}
