import { PageJsonLd } from "@/components/seo/PageJsonLd";
import BlogListView from "@/components/store/BlogListView";
import { dbConnect } from "@/lib/db";
import { loadBlogIndexBootstrap } from "@/lib/storeBlogData";
import { buildPageMetadata } from "@/lib/pageMetadata";
import { ROBOTS_INDEX_FOLLOW, ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";
import { withSafeMetadata } from "@/lib/safeMetadata";

export const dynamic = "force-dynamic";

function blogsListingIsFaceted(sp) {
  const page = Math.max(1, parseInt(String(sp.page || "1"), 10) || 1);
  const search = String(sp.search || sp.q || "").trim();
  const sort = String(sp.sort || "").trim();
  const filter = String(sp.filter || sp.category || "").trim();
  // S1: any search/q/sort/filter (or page>1) → noindex,follow; canonical stays /blogs.
  return page > 1 || Boolean(search || sort || filter);
}

export const generateMetadata = withSafeMetadata(async function blogsMetadata({ searchParams }) {
  const sp = (await searchParams) || {};
  const noIndex = blogsListingIsFaceted(sp);
  const base = buildPageMetadata({
    title: "Car Accessories Blog | Guides & Tips | CrazzyCars.pk",
    description:
      "Expert car accessories guides, fitment tips and aftercare advice from CrazzyCars.pk — body kits, LED lights, carbon fiber and more for Pakistan.",
    path: "/blogs",
    absoluteTitle: true,
    noIndex,
  });
  return {
    ...base,
    robots: noIndex ? ROBOTS_NOINDEX_FOLLOW : ROBOTS_INDEX_FOLLOW,
  };
});

export default async function BlogPage({ searchParams }) {
  const params = await searchParams;
  const page = parseInt(params?.page, 10) || 1;
  const limit = 12;
  let initial = null;
  try {
    await dbConnect();
    initial = await loadBlogIndexBootstrap({ page, limit });
  } catch (err) {
    console.error("[blogs] SSR load failed:", err?.message || err);
  }

  const categorySet = new Set();
  for (const post of initial?.allPosts || []) {
    for (const c of post.categories || []) {
      if (typeof c === "string" && c.trim()) categorySet.add(c.trim());
    }
  }

  // Blog + ItemList of the posts on this page + breadcrumb (SEO plan 2.5).
  const SITE_URL = "https://crazzycars.pk";
  const blogItemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: (initial?.posts || [])
      .filter((p) => p?.slug)
      .map((p, i) => ({
        "@type": "ListItem",
        position: (page - 1) * limit + i + 1,
        url: `${SITE_URL}/blogs/${p.slug}`,
        name: String(p.title || p.slug),
      })),
  };

  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
      <PageJsonLd
        type="Blog"
        path="/blogs"
        name="CrazzyCars.pk car accessories guides"
        extra={blogItemList.itemListElement.length ? [blogItemList] : []}
      />
      <BlogListView
        page={page}
        limit={limit}
        initialPosts={initial?.posts || []}
        initialRecent={initial?.recent || []}
        initialTotal={initial?.total || 0}
        initialTotalPages={initial?.pages || 1}
        initialCategories={[...categorySet]}
      />
    </div>
  );
}
