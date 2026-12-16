/** GET /api/reviews/badge — sidebar count next to "Reviews": waiting for approval. */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { hasCapability } from "@/lib/permissions";
import Review from "@/lib/models/Review.model";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    if (!hasCapability(user, "canManageContent")) return NextResponse.json({ success: true, pending: 0 });
    await dbConnect();
    return NextResponse.json({ success: true, pending: await Review.countDocuments({ status: "pending" }) });
  } catch {
    return NextResponse.json({ success: true, pending: 0 });
  }
}
