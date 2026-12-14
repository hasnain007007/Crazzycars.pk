import { createUrlSetHandler } from "@/lib/sitemap/route";
import { getPerCarSitemapEntries } from "@/lib/sitemap/entries";

export const dynamic = "force-dynamic";
export const GET = createUrlSetHandler(getPerCarSitemapEntries);
