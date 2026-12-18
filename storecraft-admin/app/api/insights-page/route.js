import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { signInsightsPreview } from "@/lib/insightsPreviewToken";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

const PATH = "/insights/car-accessories-pakistan-2026";

function storeOrigin() {
  return String(process.env.STOREFRONT_URL || process.env.NEXT_PUBLIC_STORE_URL || "https://crazzycars.pk").replace(/\/$/, "");
}

async function settingsDoc() {
  return (
    (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY })) || (await Settings.findOne({}))
  );
}

/** Insights page status + a 7-day owner preview link. */
export async function GET(request) {
  const user = getRequestUser(request);
  const denied = denyUnlessCapability(user, "canManageContent");
  if (denied) return denied;
  await dbConnect();
  const doc = await settingsDoc();
  const token = signInsightsPreview();
  return NextResponse.json({
    success: true,
    published: doc?.seo?.insightsPublished === true,
    url: `${storeOrigin()}${PATH}`,
    previewUrl: token ? `${storeOrigin()}${PATH}?preview=${encodeURIComponent(token)}` : "",
  });
}

/** Publish / unpublish. Only the owner's explicit click changes this. */
export async function PUT(request) {
  const user = getRequestUser(request);
  const denied = denyUnlessCapability(user, "canManageContent");
  if (denied) return denied;
  const body = await request.json().catch(() => ({}));
  if (typeof body.published !== "boolean") {
    return NextResponse.json({ success: false, error: "published must be true or false" }, { status: 400 });
  }
  await dbConnect();
  const doc = await settingsDoc();
  if (!doc) return NextResponse.json({ success: false, error: "Settings not found" }, { status: 404 });
  doc.set("seo.insightsPublished", body.published);
  await doc.save();
  await revalidateStorefront([PATH, "/about", "/llms.txt", "/sitemap-pages.xml", "/api/settings"]).catch(() => null);
  return NextResponse.json({ success: true, published: body.published });
}
