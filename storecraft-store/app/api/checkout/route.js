/**
 * Web checkout — thin adapter. Shared logic: lib/checkout/createStoreOrder.js
 * Idempotency-Key (optional but sent by CheckoutView) prevents double-submit duplicates.
 */
import { NextResponse } from "next/server";
import { createStoreOrderFromRequest } from "@/lib/checkout/createStoreOrder";
import {
  beginWebCheckoutIdempotency,
  completeWebCheckoutIdempotency,
} from "@/lib/checkout/webCheckoutIdempotency";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const gate = await beginWebCheckoutIdempotency(request);
  if (gate.mode === "replay" || gate.mode === "error") {
    return gate.response;
  }

  const runRequest =
    gate.mode === "pending"
      ? new Request(request.url, {
          method: "POST",
          headers: request.headers,
          body: gate.bodyText,
        })
      : request;

  let response;
  try {
    response = await createStoreOrderFromRequest(runRequest, {
      orderSource: "site",
      // Align with mobile: do not allow API clients to bypass store minimum.
      enforceMinOrder: true,
    });
  } catch (err) {
    if (gate.mode === "pending") {
      await completeWebCheckoutIdempotency(gate.keyDoc, gate.requestHash, null, false);
    }
    throw err;
  }

  if (gate.mode === "pending") {
    let body = null;
    try {
      body = await response.clone().json();
    } catch {
      await completeWebCheckoutIdempotency(gate.keyDoc, gate.requestHash, null, false);
      return response;
    }
    const ok = Boolean(body?.success) && response.ok;
    await completeWebCheckoutIdempotency(gate.keyDoc, gate.requestHash, body, ok);
  }

  return response;
}
