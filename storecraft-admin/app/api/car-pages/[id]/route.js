import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Vehicle from "@/lib/models/Vehicle.model";
import { cleanFaq, cleanLongText, cleanStringList } from "@/lib/seoContentClean";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

const FIELDS = "make model displayName slug pageIntro buyingGuide faq variantsNote popularUpgrades seoDraft";

async function load(request, context) {
  const user = getRequestUser(request);
  const denied = denyUnlessCapability(user, "canManageContent");
  if (denied) return { denied };
  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { denied: NextResponse.json({ success: false, error: "Invalid id." }, { status: 400 }) };
  }
  await dbConnect();
  const doc = await Vehicle.findById(id).select(FIELDS);
  if (!doc) return { denied: NextResponse.json({ success: false, error: "Not found." }, { status: 404 }) };
  return { doc };
}

export async function GET(request, context) {
  const { denied, doc } = await load(request, context);
  if (denied) return denied;
  return NextResponse.json({ success: true, data: doc.toObject() });
}

export async function PUT(request, context) {
  const { denied, doc } = await load(request, context);
  if (denied) return denied;
  const body = await request.json().catch(() => ({}));
  if (body.pageIntro !== undefined) doc.pageIntro = cleanLongText(body.pageIntro, 6000);
  if (body.buyingGuide !== undefined) doc.buyingGuide = cleanLongText(body.buyingGuide, 30000);
  if (body.faq !== undefined) doc.faq = cleanFaq(body.faq);
  if (body.variantsNote !== undefined) doc.variantsNote = cleanLongText(body.variantsNote, 1000);
  if (body.popularUpgrades !== undefined) doc.popularUpgrades = cleanStringList(body.popularUpgrades, 160, 8);
  if (body.seoDraft !== undefined) {
    const d = body.seoDraft || {};
    doc.seoDraft =
      d.pageIntro || d.buyingGuide || (d.faq || []).length
        ? {
            pageIntro: cleanLongText(d.pageIntro, 6000),
            buyingGuide: cleanLongText(d.buyingGuide, 30000),
            faq: cleanFaq(d.faq),
            variantsNote: cleanLongText(d.variantsNote, 1000),
            note: cleanLongText(d.note, 300),
            savedAt: new Date(),
          }
        : { pageIntro: "", buyingGuide: "", faq: [], variantsNote: "", note: "", savedAt: null };
  }
  // Saving only a draft changes nothing visitors see, so the page's dates must not move.
  const draftOnly = Object.keys(body).every((key) => key === "seoDraft");
  if (draftOnly) {
    await doc.save({ timestamps: false });
  } else {
    doc.contentUpdatedAt = new Date();
    await doc.save();
    await revalidateStorefront([`/cars/${doc.slug}`]).catch(() => null);
  }
  return NextResponse.json({ success: true, data: doc.toObject() });
}
