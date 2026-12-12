/**
 * GET /api/orders/badge — sidebar count next to "Orders": orders that need someone to act now
 * (customer to confirm + ready to send). Requires login; 0 when the role can't manage orders.
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { hasCapability } from "@/lib/permissions";
import Order from "@/lib/models/Order.model";
import { withoutDemo } from "@/lib/orderDemoFilter";
import { orderPipelineFilters } from "@/lib/orderPipeline";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (!hasCapability(user, "canManageOrders")) {
      return NextResponse.json({ success: true, toConfirm: 0, toShip: 0, total: 0 });
    }
    await dbConnect();
    const pipe = orderPipelineFilters(new Date());
    const [toConfirm, toShip] = await Promise.all([
      Order.countDocuments(withoutDemo(pipe.awaitingCustomer)),
      Order.countDocuments(withoutDemo(pipe.toShip)),
    ]);
    return NextResponse.json({ success: true, toConfirm, toShip, total: toConfirm + toShip });
  } catch {
    return NextResponse.json({ success: true, toConfirm: 0, toShip: 0, total: 0 });
  }
}
