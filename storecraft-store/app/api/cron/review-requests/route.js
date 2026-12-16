/**
 * GET /api/cron/review-requests — send the review emails that are due.
 * The abandoned-carts task already does this every ~30 minutes, so no separate scheduled task is
 * needed; this address is for running it on its own.
 * Auth: Authorization: Bearer $CRON_SECRET
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { runReviewRequests } from "@/lib/reviewRequestRunner";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request) {
  const secret = String(process.env.CRON_SECRET || process.env.REVALIDATE_SECRET || "").trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    await dbConnect();
    return NextResponse.json({ success: true, ...(await runReviewRequests()) });
  } catch (error) {
    console.error("[review-requests]", error?.message || error);
    return NextResponse.json({ success: false, error: "Review requests failed." }, { status: 500 });
  }
}
