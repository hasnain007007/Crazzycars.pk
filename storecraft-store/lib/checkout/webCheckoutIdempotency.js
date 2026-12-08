/**
 * Optional Idempotency-Key handling for web POST /api/checkout.
 * Mirrors mobile order idempotency so double-clicks do not create two orders.
 */
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import IdempotencyKey from "@/lib/models/IdempotencyKey.model";
import { dbConnect } from "@/lib/db";

export const WEB_CHECKOUT_IDEMPOTENCY_SCOPE = "web-checkout";

export function hashCheckoutBody(bodyText) {
  return createHash("sha256").update(String(bodyText || "")).digest("hex");
}

/**
 * @returns {Promise<{ mode: "passthrough" } | { mode: "replay", response: NextResponse } | { mode: "pending", keyDoc: object, requestHash: string, bodyText: string } | { mode: "error", response: NextResponse }>}
 */
export async function beginWebCheckoutIdempotency(request) {
  const rawKey = String(request.headers.get("idempotency-key") || "").trim();
  if (!rawKey) {
    return { mode: "passthrough" };
  }
  const idempotencyKey = rawKey.slice(0, 200);
  let bodyText;
  try {
    bodyText = await request.text();
  } catch {
    return {
      mode: "error",
      response: NextResponse.json(
        { success: false, error: "Could not read request body." },
        { status: 400 }
      ),
    };
  }
  const requestHash = hashCheckoutBody(bodyText);
  await dbConnect();

  const existing = await IdempotencyKey.findOne({
    key: idempotencyKey,
    scope: WEB_CHECKOUT_IDEMPOTENCY_SCOPE,
  }).lean();

  if (existing) {
    if (existing.requestHash && existing.requestHash !== requestHash) {
      return {
        mode: "error",
        response: NextResponse.json(
          {
            success: false,
            error: "Idempotency-Key was already used with a different request.",
          },
          { status: 409 }
        ),
      };
    }
    if (existing.status === "completed" && existing.responseBody) {
      return {
        mode: "replay",
        response: NextResponse.json(existing.responseBody, {
          status: existing.responseBody.success === false ? 400 : 200,
        }),
      };
    }
    if (existing.status === "pending") {
      return {
        mode: "error",
        response: NextResponse.json(
          {
            success: false,
            error: "Duplicate checkout in progress. Please wait a moment.",
          },
          { status: 409 }
        ),
      };
    }
    await IdempotencyKey.deleteOne({ _id: existing._id });
  }

  try {
    const keyDoc = await IdempotencyKey.create({
      key: idempotencyKey,
      scope: WEB_CHECKOUT_IDEMPOTENCY_SCOPE,
      status: "pending",
      requestHash,
    });
    return { mode: "pending", keyDoc, requestHash, bodyText };
  } catch (err) {
    if (err?.code === 11000) {
      const concurrent = await IdempotencyKey.findOne({
        key: idempotencyKey,
        scope: WEB_CHECKOUT_IDEMPOTENCY_SCOPE,
      }).lean();
      if (concurrent?.status === "completed" && concurrent.responseBody) {
        return {
          mode: "replay",
          response: NextResponse.json(concurrent.responseBody, {
            status: concurrent.responseBody.success === false ? 400 : 200,
          }),
        };
      }
      return {
        mode: "error",
        response: NextResponse.json(
          {
            success: false,
            error: "Duplicate checkout in progress. Please wait a moment.",
          },
          { status: 409 }
        ),
      };
    }
    throw err;
  }
}

export async function completeWebCheckoutIdempotency(keyDoc, requestHash, responseBody, ok) {
  if (!keyDoc?._id) return;
  await IdempotencyKey.updateOne(
    { _id: keyDoc._id },
    {
      $set: {
        status: ok ? "completed" : "failed",
        requestHash,
        responseBody: ok ? responseBody : null,
      },
    }
  );
}
