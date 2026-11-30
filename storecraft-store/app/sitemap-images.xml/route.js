import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { isIndexableEnvironment } from "@/lib/siteUrl";
import { buildImageUrlSetXml } from "@/lib/sitemap/xml";
import { getImageSitemapEntries } from "@/lib/sitemap/entries";

export const dynamic = "force-dynamic";

function xmlResponse(body) {
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}

export async function GET() {
  if (!isIndexableEnvironment({ headers: await headers() })) {
    return xmlResponse(buildImageUrlSetXml([]));
  }
  try {
    const h = await headers();
    const entries = await getImageSitemapEntries(h);
    return xmlResponse(buildImageUrlSetXml(entries));
  } catch (e) {
    console.error("sitemap-images error:", e);
    return xmlResponse(buildImageUrlSetXml([]));
  }
}
