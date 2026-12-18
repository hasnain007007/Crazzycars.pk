import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Vehicle from "@/lib/models/Vehicle.model";

/** Car pages (/cars/<slug>) with a short content status, for Admin › Car pages. */
export async function GET(request) {
  const user = getRequestUser(request);
  const denied = denyUnlessCapability(user, "canManageContent");
  if (denied) return denied;
  await dbConnect();
  const rows = await Vehicle.find({ isActive: true, segment: { $ne: "bike" } })
    .select("make model displayName slug yearFrom yearTo pageIntro buyingGuide faq seoDraft.savedAt updatedAt")
    .sort({ make: 1, model: 1, yearFrom: 1 })
    .lean();
  const data = rows.map((v) => ({
    id: String(v._id),
    name: v.displayName || `${v.make} ${v.model}`,
    slug: v.slug,
    hasIntro: Boolean(String(v.pageIntro || "").trim()),
    hasGuide: Boolean(String(v.buyingGuide || "").trim()),
    faqCount: Array.isArray(v.faq) ? v.faq.length : 0,
    draftWaiting: Boolean(v.seoDraft?.savedAt),
  }));
  return NextResponse.json({ success: true, data });
}
