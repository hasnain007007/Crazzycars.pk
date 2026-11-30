import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import BlogPost from "@/lib/models/BlogPost.model";
import { getSiteUrl } from "@/lib/siteUrl";

export const revalidate = 600;

function xmlEscape(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Blog RSS at /feed (robots.txt Allow: /feed/).
 * Sibling feeds: /feed/products.xml, /feed/ai-catalog.json
 */
export async function GET() {
  const site = getSiteUrl();
  let items = [];
  try {
    await dbConnect();
    items = await BlogPost.find({ status: "published" })
      .select("title slug excerpt publishedAt updatedAt")
      .sort({ publishedAt: -1, updatedAt: -1 })
      .limit(50)
      .lean();
  } catch (e) {
    console.error("[/feed] blog load failed:", e?.message || e);
  }

  const lastBuild = items[0]?.publishedAt || items[0]?.updatedAt || new Date();
  const itemXml = (items || [])
    .map((post) => {
      const link = `${site}/blogs/${post.slug}`;
      const pub = post.publishedAt || post.updatedAt;
      return `    <item>
      <title>${xmlEscape(post.title)}</title>
      <link>${xmlEscape(link)}</link>
      <guid isPermaLink="true">${xmlEscape(link)}</guid>
      <description>${xmlEscape(post.excerpt || post.title)}</description>
      ${pub ? `<pubDate>${new Date(pub).toUTCString()}</pubDate>` : ""}
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>CrazzyCars.pk Blog</title>
    <link>${xmlEscape(site)}/blogs</link>
    <description>Car accessories guides and tips from CrazzyCars.pk</description>
    <language>en</language>
    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>
${itemXml}
  </channel>
</rss>
`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400",
    },
  });
}
