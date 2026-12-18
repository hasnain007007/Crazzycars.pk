/**
 * Public list of owner redirects (Admin > Redirects) for the middleware.
 * Paths only — nothing private. Cached 5 minutes.
 */
import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import Redirect from "@/lib/models/Redirect.model";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await dbConnect();
    const rows = await Redirect.find({}, { fromPath: 1, toPath: 1, type: 1, _id: 0 })
      .limit(5000)
      .lean();
    return NextResponse.json(
      { redirects: rows },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } }
    );
  } catch {
    return NextResponse.json({ redirects: [] }, { status: 503 });
  }
}
