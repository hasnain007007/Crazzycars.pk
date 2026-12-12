import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { logActivity } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Coupon from "@/lib/models/Coupon.model";
import Order from "@/lib/models/Order.model";
import { requestIp } from "@/lib/requestIp";
import { NOT_DEMO } from "@/lib/orderDemoFilter";
import { csvDate, csvResponse } from "@/lib/csvExport";

function displayStatus(doc) {
  if (doc.status === "inactive") return "inactive";
  if (doc.startsAt && new Date(doc.startsAt) > new Date()) return "scheduled";
  if (doc.expiryDate && new Date(doc.expiryDate) < new Date()) return "expired";
  const lim = Number(doc.usageLimit) || 0;
  if (lim > 0 && (doc.usedCount || 0) >= lim) return "expired";
  return "active";
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  try {
    if (!getRequestUser(request)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const filterParam = (searchParams.get("filter") || "all").trim();
    const search = (searchParams.get("search") || "").trim();

    const filter = {};
    if (search) filter.code = new RegExp(escapeRegex(search), "i");

    const docs = await Coupon.find(filter).sort({ createdAt: -1 }).populate("categoryIds", "name slug").lean();

    const startDay = new Date();
    startDay.setUTCHours(0, 0, 0, 0);
    const since30 = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const withCode = { ...NOT_DEMO, couponCode: { $nin: ["", null] }, orderStatus: { $ne: "cancelled" } };
    const [usedToday, perCode, last30] = await Promise.all([
      Order.countDocuments({ ...withCode, createdAt: { $gte: startDay } }),
      // What each code brought in: orders, sales and discount given (cancelled orders left out).
      Order.aggregate([
        { $match: withCode },
        {
          $group: {
            _id: { $toUpper: "$couponCode" },
            orders: { $sum: 1 },
            sales: { $sum: { $ifNull: ["$pricing.total", 0] } },
            discount: { $sum: { $ifNull: ["$pricing.discount", 0] } },
            lastUsedAt: { $max: "$createdAt" },
          },
        },
      ]),
      Order.aggregate([
        { $match: { ...withCode, createdAt: { $gte: since30 } } },
        { $group: { _id: null, orders: { $sum: 1 }, sales: { $sum: { $ifNull: ["$pricing.total", 0] } }, discount: { $sum: { $ifNull: ["$pricing.discount", 0] } } } },
      ]),
    ]);
    const perf = new Map(perCode.map((r) => [String(r._id || ""), r]));

    let rows = docs.map((d) => ({
      id: d._id.toString(),
      code: d.code,
      discountType: d.discountType,
      discountValue: d.discountValue,
      minOrderAmount: d.minOrderAmount,
      maxDiscount: d.maxDiscount,
      usageLimit: d.usageLimit,
      usedCount: d.usedCount || 0,
      expiryDate: d.expiryDate,
      startsAt: d.startsAt || null,
      oncePerCustomer: d.oncePerCustomer === true,
      status: d.status,
      appliesTo: d.appliesTo,
      categoryIds: (d.categoryIds || []).map((c) => (typeof c === "object" && c?._id ? c._id.toString() : String(c))),
      categories: (d.categoryIds || [])
        .map((c) => (typeof c === "object" && c?.name ? c.name : ""))
        .filter(Boolean),
      displayStatus: displayStatus(d),
      updatedAt: d.updatedAt,
      createdAt: d.createdAt,
      orders: perf.get(d.code)?.orders || 0,
      sales: Math.round(perf.get(d.code)?.sales || 0),
      discountGiven: Math.round(perf.get(d.code)?.discount || 0),
      lastUsedAt: perf.get(d.code)?.lastUsedAt || null,
    }));

    if (filterParam === "active") rows = rows.filter((r) => r.displayStatus === "active");
    if (filterParam === "expired") rows = rows.filter((r) => r.displayStatus === "expired");
    if (filterParam === "inactive") rows = rows.filter((r) => r.displayStatus === "inactive");
    if (filterParam === "scheduled") rows = rows.filter((r) => r.displayStatus === "scheduled");

    if (searchParams.get("format") === "csv") {
      const headers = ["Code", "Discount", "Min order", "Max discount", "Used", "Usage limit", "Ends", "Status", "Orders", "Sales", "Discount given", "Last used"];
      return csvResponse(
        "coupons",
        headers,
        rows.map((r) => ({
          Code: r.code,
          Discount: r.discountType === "percentage" ? `${r.discountValue}%` : `Rs ${r.discountValue}`,
          "Min order": r.minOrderAmount || 0,
          "Max discount": r.maxDiscount || 0,
          Used: r.usedCount,
          "Usage limit": r.usageLimit || "",
          Ends: csvDate(r.expiryDate),
          Status: r.displayStatus,
          Orders: r.orders,
          Sales: r.sales,
          "Discount given": r.discountGiven,
          "Last used": csvDate(r.lastUsedAt),
        }))
      );
    }

    const all = await Coupon.find({}).lean();
    const total = all.length;
    const activeN = all.filter((d) => displayStatus(d) === "active").length;
    const expiredN = all.filter((d) => displayStatus(d) === "expired").length;
    const inactiveN = all.filter((d) => displayStatus(d) === "inactive").length;
    const scheduledN = all.filter((d) => displayStatus(d) === "scheduled").length;
    const l30 = last30[0] || {};

    return NextResponse.json({
      success: true,
      coupons: rows,
      stats: {
        total,
        active: activeN,
        expired: expiredN,
        inactive: inactiveN,
        scheduled: scheduledN,
        usedToday,
        orders30: l30.orders || 0,
        sales30: Math.round(l30.sales || 0),
        discount30: Math.round(l30.discount || 0),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load coupons." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageCoupons");
    if (denied) return denied;
    await dbConnect();
    const body = await request.json();

    const code = String(body.code || "")
      .trim()
      .toUpperCase();
    if (!code) {
      return NextResponse.json({ success: false, error: "Code is required." }, { status: 400 });
    }
    const discountType = body.discountType === "fixed" ? "fixed" : "percentage";
    const discountValue = Number(body.discountValue);
    if (!Number.isFinite(discountValue) || discountValue < 0) {
      return NextResponse.json({ success: false, error: "Invalid discount value." }, { status: 400 });
    }

    const doc = await Coupon.create({
      code,
      discountType,
      discountValue,
      minOrderAmount: Math.max(0, Number(body.minOrderAmount) || 0),
      maxDiscount: Math.max(0, Number(body.maxDiscount) || 0),
      usageLimit: Math.max(0, parseInt(body.usageLimit, 10) || 0),
      usedCount: 0,
      expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
      startsAt: body.startsAt ? new Date(body.startsAt) : null,
      oncePerCustomer: body.oncePerCustomer === true,
      status: body.status === "inactive" ? "inactive" : "active",
      appliesTo: body.appliesTo === "categories" ? "categories" : "all",
      categoryIds: Array.isArray(body.categoryIds)
        ? body.categoryIds.filter((id) => mongoose.Types.ObjectId.isValid(id))
        : [],
    });

    await logActivity({
      user: user.userId,
      userName: user.name || "Admin",
      action: `Coupon created: ${doc.code}`,
      resource: "Coupon",
      resourceId: doc._id.toString(),
      type: "coupon",
      ip: requestIp(request),
    });

    const lean = await Coupon.findById(doc._id).populate("categoryIds", "name").lean();
    return NextResponse.json({ success: true, coupon: lean });
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json({ success: false, error: "Code already exists." }, { status: 400 });
    }
    return NextResponse.json(
      { success: false, error: error.message || "Create failed." },
      { status: 500 }
    );
  }
}
