import { cache } from "react";
import { unstable_cache } from "next/cache";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { dbConnect } from "@/lib/db";
import { ownBlogPhoto } from "@/lib/blogCover";
import BlogPost from "@/lib/models/BlogPost.model";
import "@/lib/models/Product.model";
import nextDynamic from "next/dynamic";

const BlogPostView = nextDynamic(() => import("@/components/store/BlogPostView"), { ssr: true });
import { InternalBlogLinks } from "@/components/store/InternalBlogLinks";
import { DetailNeighborNav } from "@/components/store/DetailNeighborNav";
import { loadBlogNeighbors } from "@/lib/storeNeighborLoaders";
import { getSiteUrl } from "@/lib/siteUrl";
import { withSafeMetadata, isNextNavigationError } from "@/lib/safeMetadata";
import { safeJsonLd } from "@/lib/safeJsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { sanitizeBlogHtml } from "@/lib/sanitizeHtml";
import { recordBlogPostPageView } from "@/lib/blogEngagement";
import { blogContentModifiedAt } from "@/lib/blogContentDate";
import { faqPageJsonLd } from "@/lib/seo/keywordStrategyFaqs";
import { extractBodyFaq } from "@/lib/seo/bodyFaq";
import { FaqSection } from "@/components/store/FaqSection";
import { stripEmbeddedFaqHtml } from "@/lib/seo/stripEmbeddedFaqHtml";
import { relatedGuidesForBlog } from "@/lib/seo/blogInternalLinks.mjs";
import { dbRelatedGuidesForBlog } from "@/lib/seo/blogLinksFromDb";
import { BRAND } from "@/lib/brand";
import { blogAuthorJsonLd, resolveBlogAuthor } from "@/lib/seo/blogAuthor";
import {
  policyBlogCanonicalMeta,
  scrubPolicyConflictPlain,
} from "@/lib/scrubPolicyConflictCopy";

/** ISR — view counter runs in after() so HTML can be cached (S7c). */
export const revalidate = 600;

const BASE_URL = getSiteUrl();

function withClientId(doc) {
  if (!doc || typeof doc !== "object") return doc;
  const id = doc.id || doc._id;
  return {
    ...doc,
    id: id != null ? String(id) : undefined,
    ...(doc.featuredImage ? { featuredImage: ownBlogPhoto(doc.featuredImage) } : {}),
  };
}

/** Metadata-only read — must NOT increment views (metadata + page share one request). */
const loadBlogPostForMeta = cache(async (slug) => {
  try {
    await dbConnect();
    const post = await BlogPost.findOne({
      slug: String(slug),
      status: "published",
    })
      .select(
        "title slug excerpt featuredImage publishedAt contentUpdatedAt createdAt updatedAt categories tags author seo"
      )
      .lean();
    if (!post) return null;
    return withClientId(JSON.parse(JSON.stringify(post)));
  } catch (e) {
    console.error("Blog post meta load error:", e);
    return null;
  }
});

/** Cached published post body — no view increment (S7c). */
const loadBlogPostCached = cache(async (slug) => {
  const key = String(slug || "").trim();
  if (!key) return null;
  return unstable_cache(
    async () => {
      try {
        await dbConnect();
        const post = await BlogPost.findOne({ slug: key, status: "published" }).lean();
        if (!post) return null;
        const plain = JSON.parse(JSON.stringify(post));
        // A waiting draft update must never reach the public page.
        delete plain.draftRevision;
        return withClientId({ ...plain, content: sanitizeBlogHtml(plain.content) });
      } catch (e) {
        console.error("Blog post load error:", e);
        return null;
      }
    },
    ["blog-post", key],
    { revalidate: 600, tags: [`blog:${key}`] }
  )();
});

const loadRecentPosts = cache(async (excludeSlug) => {
  const key = String(excludeSlug || "").trim();
  return unstable_cache(
    async () => {
      try {
        await dbConnect();
        const posts = await BlogPost.find({
          status: "published",
          slug: { $ne: key },
        })
          .select("title slug featuredImage publishedAt readTime categories")
          .sort({ publishedAt: -1 })
          .limit(3)
          .lean();
        return JSON.parse(JSON.stringify(posts)).map((p) => withClientId(p));
      } catch {
        return [];
      }
    },
    ["blog-recent", key],
    { revalidate: 600, tags: ["blog:list"] }
  )();
});

export const generateMetadata = withSafeMetadata(async function blogPostMetadata({ params }) {
  const { slug } = await params;
  const post = await loadBlogPostForMeta(slug);
  if (!post) return { title: "Blog Not Found" };
  const modified = blogContentModifiedAt(post);
  const policyMeta = policyBlogCanonicalMeta(String(slug || ""));
  const metaTitle =
    policyMeta?.title ||
    post.seo?.metaTitle ||
    `${post.title} | ${BRAND} Blog`;
  const metaDescriptionRaw =
    policyMeta?.metaDescription ||
    scrubPolicyConflictPlain(post.seo?.metaDescription || post.excerpt || post.title);
  // Hard cap for C4 (≤160 characters) even if a DB excerpt is longer.
  const metaDescription =
    [...String(metaDescriptionRaw || "")].length > 160
      ? `${[...String(metaDescriptionRaw)].slice(0, 157).join("")}…`
      : String(metaDescriptionRaw || "");
  const rawImg = post.featuredImage?.url || `${BASE_URL}/crazzycars-og-banner.jpg`;
  const ogImage = /^https?:\/\//i.test(rawImg)
    ? rawImg
    : `${BASE_URL}${rawImg.startsWith("/") ? "" : "/"}${rawImg}`;
  const usingDefaultOg = !post.featuredImage?.url;
  return {
    // Absolute so the root layout does not append the store name a second time.
    title: { absolute: metaTitle },
    description: metaDescription,
    authors: [{ name: resolveBlogAuthor(post.author).name }],
    publishedTime: post.publishedAt || post.createdAt,
    modifiedTime: modified,
    alternates: {
      canonical: `${BASE_URL}/blogs/${slug}`,
    },
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      type: "article",
      publishedTime: post.publishedAt || post.createdAt,
      modifiedTime: modified,
      authors: [resolveBlogAuthor(post.author).name],
      images: [
        {
          url: ogImage,
          width: 1200,
          height: usingDefaultOg ? 675 : 630,
          ...(usingDefaultOg ? { type: "image/jpeg" } : {}),
          alt: metaTitle,
        },
      ],
      url: `${BASE_URL}/blogs/${slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDescription,
      images: [ogImage],
    },
  };
});

export default async function BlogPostPage({ params }) {
  try {
    const { slug } = await params;

    if (!slug) {
      notFound();
    }

    const slugStr = String(slug).trim();
    if (!slugStr) {
      notFound();
    }

    const [post, recentPosts] = await Promise.all([
      loadBlogPostCached(slugStr),
      loadRecentPosts(slugStr),
    ]);

    if (!post) {
      notFound();
    }

    // Non-blocking view bump — must not force-dynamic the HTML (S7c).
    after(() => {
      recordBlogPostPageView(BlogPost, slugStr).catch(() => {});
    });

    const relatedGuides = [
      ...relatedGuidesForBlog(post),
      ...(await dbRelatedGuidesForBlog(post, 5)),
    ]
      .filter((l, i, arr) => l?.href && arr.findIndex((x) => x.href === l.href) === i)
      .slice(0, 5);

    const articleSection = Array.isArray(post.categories)
      ? post.categories.map((c) => String(c).trim()).filter(Boolean)
      : [];
    const keywords = Array.isArray(post.tags)
      ? post.tags.map((t) => String(t).trim()).filter(Boolean)
      : [];

    const modified = blogContentModifiedAt(post);
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.excerpt || post.title,
      image: post.featuredImage?.url || "",
      datePublished: post.publishedAt || post.createdAt,
      dateModified: modified,
      author: blogAuthorJsonLd(post.author, BASE_URL),
      publisher: {
        "@type": "AutoPartsStore",
        "@id": `${BASE_URL}/#org`,
        name: BRAND,
        logo: {
          "@type": "ImageObject",
          url: `${BASE_URL}/logo.png`,
        },
      },
      inLanguage: "en-PK",
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `${BASE_URL}/blogs/${post.slug}`,
      },
      ...(articleSection.length ? { articleSection } : {}),
      ...(keywords.length ? { keywords: keywords.join(", ") } : {}),
    };

    // Home > Blog > Post (SEO plan 2.4) — matches the visible blog breadcrumb.
    const breadcrumbLd = breadcrumbJsonLd([
      { name: "Home", url: "/" },
      { name: "Blog", url: "/blogs" },
      { name: post.title, url: `/blogs/${post.slug}` },
    ]);

    const faqItems = (Array.isArray(post.faq) ? post.faq : [])
      .map((f) => ({
        question: String(f?.question || "").trim(),
        answer: String(f?.answer || "").trim(),
      }))
      .filter((f) => f.question && f.answer);
    // No structured FAQ list: use the questions written in the post body (same text readers see).
    const faqLd = faqPageJsonLd(faqItems.length ? faqItems : extractBodyFaq(post.content));
    // When FaqSection renders, strip any embedded FAQ heading block from body HTML
    // (case/spacing variants; some posts embed the block more than once).
    const postForView =
      faqItems.length > 0
        ? {
            ...post,
            author: resolveBlogAuthor(post.author),
            contentModifiedAt: modified,
            content: stripEmbeddedFaqHtml(String(post.content || "")),
          }
        : { ...post, author: resolveBlogAuthor(post.author), contentModifiedAt: modified };

    return (
      <div style={{ background: "#FFFFFF", minHeight: "100vh" }}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }} />
        {faqLd ? (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqLd) }} />
        ) : null}
        <BlogPostView initialPost={postForView} initialRecent={recentPosts} />
        <FaqSection title="Frequently asked questions" items={faqItems} />
        <DetailNeighborNav {...(await loadBlogNeighbors(post))} />
        <InternalBlogLinks title="Related guides" links={relatedGuides} />
      </div>
    );
  } catch (error) {
    if (isNextNavigationError(error)) throw error;
    console.error("Blog post page error:", error);
    throw error;
  }
}
