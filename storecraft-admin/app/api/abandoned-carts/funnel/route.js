/**
 * GET /api/abandoned-carts/funnel?days=30 — cart recovery funnel and per-channel results
 * for carts started in the last `days` days (carts are kept 45 days).
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import CartSession from "@/lib/models/CartSession.model";
import { buildCartFunnel } from "@/lib/cartFunnel";
import { attachOrderTotals } from "@/lib/cartOrderTotals";
import { whatsappCloudConfig } from "@/lib/whatsappCloud";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;

    const days = [7, 30].includes(Number(request.nextUrl.searchParams.get("days")))
      ? Number(request.nextUrl.searchParams.get("days"))
      : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    await dbConnect();
    const carts = await CartSession.find({
      createdAt: { $gte: since },
      $or: [{ itemCount: { $gt: 0 } }, { status: "recovered" }],
    })
      .select("status itemCount subtotal push.endpoint customer.phone customer.phoneValid customer.email reminders recoveredAt convertedOrderId convertedOrderNumber")
      .limit(20000)
      .lean();

    await attachOrderTotals(carts);
    const funnel = buildCartFunnel(carts);
    return NextResponse.json({
      success: true,
      days,
      ...funnel,
      whatsappConfigured: whatsappCloudConfig().configured,
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Failed" }, { status: 500 });
  }
}
