/**
 * GET /api/abandoned-carts/count — sidebar badge: abandoned carts with a phone that nobody
 * has messaged on WhatsApp yet ("To follow up"). Cheap count; returns 0 when not allowed.
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { hasCapability } from "@/lib/permissions";
import CartSession from "@/lib/models/CartSession.model";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user || !hasCapability(user, "canManageOrders")) {
      return NextResponse.json({ success: true, toFollowUp: 0 });
    }
    await dbConnect();
    const toFollowUp = await CartSession.countDocuments({
      status: "abandoned",
      itemCount: { $gt: 0 },
      "reminders.channel": { $ne: "whatsapp" },
      $or: [
        { "customer.phone": { $exists: true, $nin: [null, ""] } },
        { "shippingAddress.phone": { $exists: true, $nin: [null, ""] } },
      ],
    });
    return NextResponse.json({ success: true, toFollowUp });
  } catch {
    return NextResponse.json({ success: true, toFollowUp: 0 });
  }
}
