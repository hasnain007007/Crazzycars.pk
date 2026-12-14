/**
 * Mobile address update / delete.
 * PUT    /api/mobile/v1/me/addresses/:id
 * DELETE /api/mobile/v1/me/addresses/:id
 */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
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

export async function PUT(request, context) {
  let authCtx;
  try {
    authCtx = await requireMobileAuth(request);
  } catch (err) {
    return mobileError(err.code || "UNAUTHORIZED", err.message, { status: err.statusCode || 401 });
  }
  const id = (await context.params).id;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return mobileError("VALIDATION_ERROR", "Invalid address id.", { status: 400 });
  }
  await dbConnect();
  const customer = await Customer.findById(authCtx.customer._id);
  if (!customer) return mobileError("NOT_FOUND", "Customer not found.", { status: 404 });
  const existing = (customer.addresses || []).id(id);
  if (!existing) return mobileError("NOT_FOUND", "Address not found.", { status: 404 });

  const body = await request.json().catch(() => ({}));
  const addr = normalizeAddressInput({ ...(existing.toObject?.() || existing), ...body });
  const errors = validateAddress(addr);
  if (Object.keys(errors).length) {
    return mobileError("VALIDATION_ERROR", Object.values(errors)[0], { status: 400, errors });
  }
  if (addr.isDefault) {
    customer.addresses.forEach((a) => {
      a.isDefault = false;
    });
  }
  Object.assign(existing, addr);
  if (!(customer.addresses || []).some((a) => a.isDefault) && customer.addresses?.length) {
    existing.isDefault = true;
  }
  syncLegacyAddress(customer);
  customer.markModified("addresses");
  await customer.save();
  return NextResponse.json({
    addresses: listAddresses(customer),
    address: serializeAddress(existing),
  });
}

export async function DELETE(request, context) {
  let authCtx;
  try {
    authCtx = await requireMobileAuth(request);
  } catch (err) {
    return mobileError(err.code || "UNAUTHORIZED", err.message, { status: err.statusCode || 401 });
  }
  const id = (await context.params).id;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return mobileError("VALIDATION_ERROR", "Invalid address id.", { status: 400 });
  }
  await dbConnect();
  const customer = await Customer.findById(authCtx.customer._id);
  if (!customer) return mobileError("NOT_FOUND", "Customer not found.", { status: 404 });
  const existing = (customer.addresses || []).id(id);
  if (!existing) return mobileError("NOT_FOUND", "Address not found.", { status: 404 });
  const wasDefault = Boolean(existing.isDefault);
  existing.deleteOne();
  if (wasDefault && customer.addresses?.length) customer.addresses[0].isDefault = true;
  syncLegacyAddress(customer);
  customer.markModified("addresses");
  await customer.save();
  return NextResponse.json({ addresses: listAddresses(customer) });
}
