import { Inter, Rajdhani } from "next/font/google";
import { cache, Suspense } from "react";
import dynamic from "next/dynamic";
import AnalyticsScripts from "@/components/store/AnalyticsScripts";
import AnnouncementBar from "@/components/store/AnnouncementBar";
import { ClientOnlyWidgets, LivePresenceClient } from "@/components/store/ClientOnlyWidgets";
import LazyToaster from "@/components/store/LazyToaster";
import MerchantWidgetScripts from "@/components/store/MerchantWidgetScripts";
import ThemeInjector from "@/components/store/ThemeInjector";
import { StoreFooter } from "@/components/store/StoreFooter";
import { StoreHeader } from "@/components/store/StoreHeader";
import AdvancePayStrip, { AdvancePayBand } from "@/components/store/AdvancePayStrip";
import { StoreProviders } from "@/components/store/StoreProviders";
import { CustomerProvider } from "@/lib/customerAuth";
import { getPublicStoreSettings } from "@/lib/serverSettings";
import { isShopifyEnabled } from "@/lib/shopify";
import { fetchCategoryTreeServer } from "@/lib/serverCategoryTree";
import { ensureLiveLinkTargets } from "@/lib/liveLinkTargetsServer";
import { collectCategorySlugs, filterLinksToLiveCategories } from "@/lib/emptyLeafCategory";
import { getSiteUrl, isIndexableEnvironment, absoluteUrl } from "@/lib/siteUrl";
import { buildFaviconMetadata } from "@/lib/faviconUrl";
import { sanitizeMetadata, withSafeMetadata } from "@/lib/safeMetadata";
import { safeJsonLd } from "@/lib/safeJsonLd";
import { organizationJsonLd as buildOrgLd } from "@/lib/seo/jsonld";
import { resolveStoreLogoUrl } from "@/lib/storeLogo";
import { BRAND_NAME, TITLE_SUFFIX, withBrandTitleSuffix } from "@/lib/brand";
import { STORE_NAP } from "@/config/store-nap";
import { STORE_CONTACT } from "@/config/store-policy";
import { CriticalStyle, NavLoaderScript } from "@/components/store/InlineBoot";
import MotionEffects from "@/components/store/MotionEffects";
import AddedBar from "@/components/store/AddedBar";
import "./globals.css";

const MobileBottomNav = dynamic(() => import("@/components/store/MobileBottomNav"));
const ScrollToTop = dynamic(() => import("@/components/store/ScrollToTop"));

/** Cache HTML for 5 min — major TTFB win vs force-dynamic. */
export const revalidate = 300;

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  // optional: no late swap CLS when preload is off (swap+no-preload caused ~0.08 CLS).
  display: "optional",
  weight: ["400", "600"],
  preload: false,
  adjustFontFallback: true,
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  variable: "--font-rajdhani",
  display: "optional",
  weight: ["600", "700"],
  preload: false,
  adjustFontFallback: true,
});

const FALLBACK_DESCRIPTION =
  "Buy car accessories online in Pakistan — splitters, body kits, LED lights, carbon fiber accessories & more. COD on eligible items. CrazzyCars.pk";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

const getLayoutSettings = cache(getPublicStoreSettings);

/**
 * Settings fields no browser code reads (checked 2026-12-28). Server components
 * get them from getLayoutSettings directly; leaving them out of the props given
 * to the client components keeps them out of every page's RSC payload.
 */
const SERVER_ONLY_SETTINGS = [
  "homepageSettings",
  "checkoutSuccess",
  "whatsappNormalized",
  "contactPage",
  "homepageIntroHtml",
  "footerText",
];

function settingsForBrowser(settings) {
  if (!settings || typeof settings !== "object") return settings;
  const out = { ...settings };
  for (const key of SERVER_ONLY_SETTINGS) delete out[key];
  if (out.productBadgeUi && typeof out.productBadgeUi === "object" && "raw" in out.productBadgeUi) {
    // `raw` is the editor's source copy; mapProductBadgeSettings() drops it too.
    const { raw: _raw, ...badgeUi } = out.productBadgeUi;
    out.productBadgeUi = badgeUi;
  }
  return out;
}

function robotsFromSeo(robotsTxt) {
  const s = String(robotsTxt || "index, follow").toLowerCase();
  const noindex = s.includes("noindex");
  const nofollow = s.includes("nofollow");
  return {
    index: !noindex,
    follow: !nofollow,
    googleBot: {
      index: !noindex,
      follow: !nofollow,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  };
}

export const generateMetadata = withSafeMetadata(async function rootMetadata() {
  try {
    const settings = await getLayoutSettings();
    const seo = settings?.seo || {};
    const general = settings?.general || {};
    const storeName = BRAND_NAME;

    const title = withBrandTitleSuffix(
      seo.metaTitle?.trim() || seo.defaultMetaTitle?.trim() || storeName
    );
    const description =
      seo.metaDescription?.trim() ||
      seo.defaultMetaDescription?.trim() ||
      FALLBACK_DESCRIPTION;
    const siteUrl = getSiteUrl();
    // Homepage canonical is set in app/page.jsx — keep root layout free of a sitewide canonical.

    const ogTitle = withBrandTitleSuffix(seo.ogTitle?.trim() || title);
    const ogDescription = seo.ogDescription?.trim() || description;
    // Allow site-relative, same-host, and Cloudinary uploads from admin SEO settings.
    const configuredOg = seo.ogImage?.trim() || "";
    let ogSafe = "";
    if (configuredOg) {
      try {
        if (configuredOg.startsWith("/")) {
          ogSafe = absoluteUrl(configuredOg);
        } else {
          const parsed = new URL(configuredOg, siteUrl);
          const host = parsed.hostname.replace(/^www\./, "");
          const siteHost = new URL(siteUrl).hostname.replace(/^www\./, "");
          const isHttps = parsed.protocol === "https:" || parsed.protocol === "http:";
          const allowed =
            host === siteHost ||
            host === "res.cloudinary.com" ||
            host.endsWith(".cloudinary.com");
          if (isHttps && allowed) {
            ogSafe = parsed.href;
          }
        }
      } catch {
        ogSafe = "";
      }
    }
    const ogImageUrl = ogSafe || absoluteUrl("/crazzycars-og-banner.jpg");

    const gsc = seo.googleSearchConsoleId?.trim();
    const bing = String(seo.bingSiteVerification || "").trim();
    const verification = {
      ...(gsc ? { google: gsc } : {}),
      ...(bing ? { other: { "msvalidate.01": bing } } : {}),
    };

    const icons = buildFaviconMetadata(general);

    let metadataBase;
    try {
      metadataBase = new URL(siteUrl);
    } catch {
      metadataBase = new URL("https://crazzycars.pk");
    }

    return sanitizeMetadata({
      metadataBase,
      // No auto-suffix template — children call withBrandTitleSuffix so we never
      // append "| CrazzyCars.pk" when the total would exceed 60 (or mid-truncate).
      title: {
        default: title,
        template: "%s",
      },
      description,
      icons,
      authors: [{ name: BRAND_NAME }],
      creator: BRAND_NAME,
      publisher: BRAND_NAME,
      robots: isIndexableEnvironment() ? robotsFromSeo(seo.robotsTxt) : { index: false, follow: false },
      openGraph: {
        title: ogTitle,
        description: ogDescription,
        locale: "en_PK",
        type: "website",
        siteName: BRAND_NAME,
        url: siteUrl,
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 675,
            type: "image/jpeg",
            alt: storeName,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: ogTitle,
        description: ogDescription,
        images: [ogImageUrl],
      },
      // Do NOT set alternates.canonical here — a sitewide homepage canonical
      // makes every page look like a duplicate of /. Child routes set their own.
      verification,
    });
  } catch (e) {
    console.error("generateMetadata error:", e);
    let metadataBase;
    try {
      metadataBase = new URL(getSiteUrl());
    } catch {
      metadataBase = new URL("https://crazzycars.pk");
    }
    return sanitizeMetadata({
      metadataBase,
      title: `Car Accessories Pakistan${TITLE_SUFFIX}`,
      description: FALLBACK_DESCRIPTION,
      icons: buildFaviconMetadata(),
      robots: isIndexableEnvironment() ? undefined : { index: false, follow: false },
      openGraph: {
        type: "website",
        siteName: BRAND_NAME,
        images: [
          {
            url: absoluteUrl("/crazzycars-og-banner.jpg"),
            width: 1200,
            height: 675,
            type: "image/jpeg",
            alt: BRAND_NAME,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        images: [absoluteUrl("/crazzycars-og-banner.jpg")],
      },
    });
  }
});

export default async function RootLayout({ children }) {
  let settings = {};
  try {
    settings = await getLayoutSettings();
    const footerRaw = settings?.footer || {};
    settings = {
      ...settings,
      footer: {
        ...footerRaw,
        copyrightText: footerRaw.copyrightText || settings?.footerMeta?.copyrightText || "",
        tagline: footerRaw.tagline || settings?.footerMeta?.tagline || "Car accessories shop in Gujranwala",
        paymentMethods: footerRaw.paymentMethods || settings?.footerMeta?.paymentMethods || [],
        shopLinks: footerRaw.shopLinks || [],
        customerCareLinks: footerRaw.customerCareLinks || [],
        categoriesLinks: footerRaw.categoriesLinks || [],
        social: footerRaw.social || settings?.footerMeta?.social || {},
      },
    };
  } catch (e) {
    console.error("RootLayout settings error:", e);
  }

  const [categoryTree] = await Promise.all([fetchCategoryTreeServer(), ensureLiveLinkTargets()]);
  const liveCategorySlugs = collectCategorySlugs(categoryTree);
  if (settings?.footer) {
    settings = {
      ...settings,
      footer: {
        ...settings.footer,
        categoriesLinks: filterLinksToLiveCategories(settings.footer.categoriesLinks, liveCategorySlugs),
        shopLinks: filterLinksToLiveCategories(settings.footer.shopLinks, liveCategorySlugs),
      },
    };
  }

  const appearance = settings?.appearance || {};
  const general = settings?.general || {};
  const seo = settings?.seo || {};
  const storeName = BRAND_NAME;
  const baseUrl = getSiteUrl();
  const description =
    seo.metaDescription?.trim() || seo.defaultMetaDescription?.trim() || FALLBACK_DESCRIPTION;

  const logoUrl =
    resolveStoreLogoUrl(settings) ||
    seo.logoUrl?.trim() ||
    `${baseUrl}/logo.png`;
  const orgImage =
    seo.ogImage?.trim() ||
    `${baseUrl}/crazzycars-og-banner.jpg`;

  // NAP (address/geo/hours/shop phone/sameAs) is forced from STORE_NAP inside buildOrgLd.
  const organizationJsonLd = buildOrgLd({
    name: BRAND_NAME,
    logo: logoUrl,
    image: orgImage,
    ogImage: orgImage,
    email: general.email || STORE_CONTACT.email || undefined,
    whatsapp: general.whatsapp || STORE_CONTACT.whatsapp || STORE_CONTACT.phoneE164,
    mapUrl: general.mapUrl || general.googleMapsUrl || STORE_NAP.mapUrl || undefined,
    googleMapsUrl: general.googleMapsUrl || general.mapUrl || STORE_NAP.mapUrl || undefined,
    foundingDate: general.foundingDate || "2023",
    priceRange: general.priceRange || undefined,
  });

  // WebSite JSON-LD is homepage-only (app/page.jsx) so Google's site name
  // signal is not diluted across every URL.

  const bodyFont = appearance.fontFamily || undefined;
  const browserSettings = settingsForBrowser(settings);

  return (
    <html lang="en-PK" suppressHydrationWarning className={`${inter.variable} ${rajdhani.variable}`}>
      <head>
        {/* CSS defer is injected at the very start of <head> by patch-html-css-defer.cjs
            (Next hoists stylesheets before any React <script>, so in-layout defer is too late). */}
        <CriticalStyle />
        {/* Home hero image preloads live only on app/page.jsx — not every route. */}
      </head>
      <body
        className="font-sans antialiased min-h-full flex flex-col"
        style={{
          background: "var(--color-background)",
          color: "var(--color-text-primary)",
          ...(bodyFont ? { fontFamily: bodyFont } : {}),
        }}
        suppressHydrationWarning
      >
        {/* Instant tap feedback (progress bar + destination skeleton) — plain JS, runs before hydration. */}
        <NavLoaderScript />
        <ThemeInjector settings={browserSettings} />
        <Suspense fallback={null}>
          <AnalyticsScripts settings={browserSettings} />
        </Suspense>
        <Suspense fallback={null}>
          <MerchantWidgetScripts />
        </Suspense>
        <Suspense fallback={null}>
          <LivePresenceClient />
        </Suspense>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd(organizationJsonLd),
          }}
        />
        <CustomerProvider>
          <StoreProviders settings={browserSettings} shopifyEnabled={isShopifyEnabled()}>
            {/* Chrome shell: fixed reserved heights so <main> does not shift when
                announcement / header / COD strip hydrate (mobile CLS target <0.1). */}
            <div className="cc-chrome">
              <Suspense fallback={<div aria-hidden className="store-announcement-bar" style={{ minHeight: 36 }} />}>
                <AnnouncementBar />
              </Suspense>
              <Suspense fallback={null}>
                <ScrollToTop />
              </Suspense>
              <Suspense
                fallback={
                  <div
                    aria-hidden
                    className="store-site-header"
                    style={{ minHeight: 56 }}
                  >
                    <div className="store-container store-header-row" style={{ height: 56 }} />
                  </div>
                }
              >
                <StoreHeader initialCategoryTree={categoryTree} />
              </Suspense>
              {/* SSR the real band immediately; client strip only hides on checkout routes. */}
              <Suspense fallback={<AdvancePayBand />}>
                <AdvancePayStrip />
              </Suspense>
            </div>
            <main className="flex-1">{children}</main>
            <Suspense fallback={null}>
              {/* Footer fetches the tree client-side (header already seeds the shared cache).
                  Bottom clearance so copyright/links clear the fixed mobile nav; black, so no pale strip shows under it. */}
              <div className="bg-black pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
                <StoreFooter settings={browserSettings} />
              </div>
            </Suspense>
            <Suspense fallback={null}>
              <ClientOnlyWidgets />
            </Suspense>
            <MotionEffects />
            <AddedBar />
            <Suspense fallback={null}>
              <MobileBottomNav />
            </Suspense>
          </StoreProviders>
        </CustomerProvider>
        <LazyToaster />
      </body>
    </html>
  );
}
