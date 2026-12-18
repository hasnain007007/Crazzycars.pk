import { NextResponse } from "next/server";
import mongoose from "mongoose";
import {
  actionRateLimitKey,
  checkActionRateLimit,
  rateLimitResponse,
  recordActionAttempt,
} from "@/lib/actionRateLimit";
import { dbConnect } from "@/lib/db";
import Review from "@/lib/models/Review.model";
import Product from "@/lib/models/Product.model";
import Order from "@/lib/models/Order.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { parseStaffNotificationEmails, sendEmail } from "@/lib/email";
import { EMAIL_BRAND, wrapEmailLayout } from "@/lib/emailLayout";
import { requestIp } from "@/lib/requestIp";
import { verifyReviewRequestToken } from "@/lib/reviewRequestToken";
import { saveReviewPhoto } from "@/lib/reviewPhoto";

const REVIEW_RATE = { maxAttempts: 3, windowMs: 60 * 60 * 1000 };

async function recalcProductRating(productId) {
  try {
    if (!productId || !mongoose.Types.ObjectId.isValid(String(productId))) return;
    await dbConnect();
    const reviews = await Review.find({
      product: productId,
      status: "approved",
      isSeed: { $ne: true },
      orderId: { $exists: true, $nin: [null, ""] },
    })
      .select("rating")
      .lean();
    const count = reviews.length;
    const avg = count > 0 ? reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / count : 0;
    const rounded = Math.round(avg * 10) / 10;
    await Product.findByIdAndUpdate(productId, {
      $set: {
        rating: rounded,
        averageRating: rounded,
        reviewCount: count,
        numReviews: count,
        totalReviews: count,
      },
    });
  } catch {
    // non-blocking
  }
}

/** Settings > Notifications > "Email on new review". */
async function notifyStaffOfReview(review) {
  const doc = await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).select("notifications").lean();
  if (doc?.notifications?.emailOnNewReview !== true) return;
  const to = parseStaffNotificationEmails(doc.notifications.notificationEmail, process.env.ADMIN_EMAIL);
  if (!to.length) return;
  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  await sendEmail({
    to,
    subject: `New review to approve: ${review.rating} out of 5`,
    html: wrapEmailLayout(
      `<h1 style="margin:0 0 10px;font-size:20px;color:#111;">New review: ${review.rating} out of 5</h1>
<p style="margin:0 0 6px;color:#374151;"><strong>${esc(review.productName)}</strong></p>
<p style="margin:0 0 14px;color:#374151;">${esc(review.reviewer?.name)}${review.reviewer?.verified ? " (delivered order)" : ""}${review.body ? `: ${esc(review.body)}` : ""}</p>
<p style="margin:0;"><a href="${EMAIL_BRAND.adminUrl}/reviews" style="color:#C41E1E;font-weight:700;">Approve or reject it in admin</a></p>`,
      { eyebrow: "Reviews" }
    ),
  });
}

export async function POST(req) {
  try {
    await dbConnect();
    const body = await req.json().catch(() => ({}));

    const {
      productId,
      productSlug,
      name,
      email,
      location,
      rating,
      title,
      body: reviewBody,
      orderId,
      token,
      photo,
    } = body;

    if (!name?.trim()) {
      return NextResponse.json({
        success: false,
        error: "Please enter your name",
      });
    }
    const ratingNum = parseInt(String(rating), 10);
    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return NextResponse.json({
        success: false,
        error: "Please select a rating",
      });
    }
    const text = String(reviewBody || "").trim();
    // From a delivered order (signed link) the stars alone are enough; the link is checked below.
    const fromOrder = Boolean(String(orderId || "").trim() && String(token || "").trim());
    if (text.length < 10 && !(fromOrder && !text)) {
      return NextResponse.json({
        success: false,
        error: "Please write at least 10 characters",
      });
    }
    if (!productId && !productSlug) {
      return NextResponse.json({
        success: false,
        error: "Product not found",
      });
    }

    let query = null;
    if (productId && mongoose.Types.ObjectId.isValid(String(productId))) {
      query = { _id: productId };
    } else if (productSlug) {
      query = { slug: String(productSlug).trim() };
    } else {
      return NextResponse.json({
        success: false,
        error: "Product not found",
      });
    }

    const product = await Product.findOne(query).select("name slug").lean();

    if (!product) {
      return NextResponse.json({
        success: false,
        error: "Product not found",
      });
    }

    // Optional signed post-delivery link → schema-eligible once approved.
    let verifiedOrderId = "";
    const orderIdStr = String(orderId || "").trim();
    const tokenStr = String(token || "").trim();
    if (orderIdStr || tokenStr) {
      if (!orderIdStr || !tokenStr || !mongoose.Types.ObjectId.isValid(orderIdStr)) {
        return NextResponse.json(
          { success: false, error: "Invalid review link. Please use the WhatsApp link we sent." },
          { status: 400 }
        );
      }
      const tokenCheck = verifyReviewRequestToken(tokenStr, orderIdStr);
      if (!tokenCheck.ok) {
        return NextResponse.json({ success: false, error: tokenCheck.error }, { status: 400 });
      }
      const order = await Order.findById(orderIdStr).select("orderStatus items").lean();
      if (!order) {
        return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
      }
      const orderStatus = String(order.orderStatus || "").toLowerCase();
      if (orderStatus && orderStatus !== "delivered" && orderStatus !== "completed") {
        return NextResponse.json(
          { success: false, error: "Reviews are only accepted after delivery." },
          { status: 400 }
        );
      }
      // Order lines store `productId` (older orders: `product`); manual orders may only have the name.
      const productName = String(product.name || "").trim().toLowerCase();
      const lineHit = (order.items || []).some((it) => {
        const pid = String(it.productId || it.product || "").trim();
        const slug = String(it.slug || it.productSlug || "").trim();
        const lineName = String(it.name || "").trim().toLowerCase();
        return (
          (pid && pid === String(product._id)) ||
          (slug && slug === String(product.slug || "")) ||
          (!pid && !slug && productName && lineName === productName)
        );
      });
      if (!lineHit) {
        return NextResponse.json(
          { success: false, error: "That product is not on this order." },
          { status: 400 }
        );
      }
      const existing = await Review.findOne({
        product: product._id,
        orderId: orderIdStr,
        status: { $in: ["pending", "approved"] },
      })
        .select("_id")
        .lean();
      if (existing) {
        return NextResponse.json(
          { success: false, error: "You already reviewed this product for this order." },
          { status: 400 }
        );
      }
      verifiedOrderId = orderIdStr;
    }

    const reviewLimitKey = actionRateLimitKey(
      `review-submit:${String(product._id)}`,
      verifiedOrderId || String(email || "anon").trim().toLowerCase() || "anon",
      requestIp(req)
    );
    const reviewLimit = await checkActionRateLimit(reviewLimitKey, REVIEW_RATE);
    if (reviewLimit.limited) {
      return rateLimitResponse(
        reviewLimit.remainingMs,
        "Too many review submissions. Please try again later."
      );
    }
    await recordActionAttempt(reviewLimitKey, REVIEW_RATE);

    // Photos only from a checked delivered-order link, never from the open product form.
    const savedPhoto = verifiedOrderId && photo ? await saveReviewPhoto(photo) : null;

    const created = await Review.create({
      product: product._id,
      productName: product.name || "",
      productSlug: product.slug || "",
      reviewer: {
        name: name.trim(),
        email: email?.trim() || "",
        location: location?.trim() || "",
        verified: Boolean(verifiedOrderId),
      },
      rating: ratingNum,
      title: title?.trim() || "",
      body: text.slice(0, 4000),
      status: "pending",
      source: "customer",
      ...(verifiedOrderId ? { orderId: verifiedOrderId } : {}),
      ...(savedPhoto ? { images: [savedPhoto] } : {}),
      isSeed: false,
    });
    recalcProductRating(created.product).catch(() => {});
    if (verifiedOrderId) {
      const now = new Date();
      await Order.updateOne({ _id: verifiedOrderId }, { $set: { "reviewRequest.reviewedAt": now } }, { timestamps: false }).catch(() => {});
      // Reviewed without being asked (tracking page link): nothing left to ask.
      await Order.updateOne({ _id: verifiedOrderId, reviewRequestedAt: null }, { $set: { reviewRequestedAt: now } }, { timestamps: false }).catch(() => {});
    }
    await notifyStaffOfReview(created).catch((e) => console.error("[review] staff email:", e?.message || e));

    return NextResponse.json({
      success: true,
      message: "Thank you for your review! It will appear after approval.",
    });
  } catch (e) {
    console.error("Review submit error:", e);
    return NextResponse.json({ success: false, error: "Failed to submit review" }, { status: 500 });
  }
}
