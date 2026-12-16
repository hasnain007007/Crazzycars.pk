"use client";

import { rememberSearch } from "@/lib/recentItems";
import { RecentSearches } from "@/components/store/RecentSearches";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useCart } from "@/context/CartContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { normalizeStoreEmail } from "@/lib/storeContact";
import { trimmedLogoUrl } from "@/lib/storeLogo";
import { getCategoryMegaColumns } from "@/lib/categories";
import { rewriteStorePath } from "@/lib/categoryHandleAliases";
import { useCustomer } from "@/lib/customerAuth";
import { CategoryMegaSsrLinks } from "@/components/store/CategoryMegaSsrLinks";
import { LazySearchSuggest } from "@/components/store/LazySearchSuggest";
import {
  LEGACY_WISHLIST_CHANGE_EVENT,
  LEGACY_WISHLIST_KEY,
  WISHLIST_CHANGE_EVENT,
  WISHLIST_KEY,
  listenDualEvent,
  readJsonStorage,
} from "@/lib/clientStorageKeys";

/** Read query string after mount — avoids useSearchParams() CSR bailout on every page. */
function useDocumentSearchParams() {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  useEffect(() => {
    const sync = () => setQuery(String(window.location.search || "").replace(/^\?/, ""));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [pathname]);
  return useMemo(() => new URLSearchParams(query), [query]);
}

const DEFAULT_NAV = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop", mega: true },
  { label: "Categories", href: "/categories", mega: true },
  { label: "Deals", href: "/shop?deals=1", deals: true },
  { label: "📦 Track Order", href: "/track-order", track: true },
  { label: "Blog", href: "/blogs" },
];

const DEFAULT_MEGA_COLS = getCategoryMegaColumns();

/** Normalize footer/settings nav hrefs without inventing fake category routes. */
function normalizeNavHref(label, href) {
  const raw = String(href || "").trim() || "/";
  const pathOnly = raw.split("?")[0].replace(/\/+$/, "") || "/";
  const labelOnly = String(label || "").trim().toLowerCase();
  const byLabel = {
    deals: "/shop?deals=1",
    blog: "/blogs",
    categories: "/categories",
    shop: "/shop",
    home: "/",
  };
  if (byLabel[labelOnly]) return byLabel[labelOnly];

  const brokenPaths = {
    "/blog": "/blogs",
  };
  if (brokenPaths[pathOnly.toLowerCase()]) return brokenPaths[pathOnly.toLowerCase()];
  const rewritten = rewriteStorePath(raw);
  if (rewritten !== raw) return rewritten;
  return raw.startsWith("/") || raw.startsWith("http") ? raw : `/${raw}`;
}

function humanizeNavLabel(label, href) {
  const cleaned = String(label || "").trim();
  if (cleaned && cleaned !== href && !cleaned.startsWith("/")) return cleaned;
  const path = String(href || "").split("?")[0].replace(/\/+$/, "") || "/";
  const map = {
    "/": "Home",
    "/shop": "Shop",
    "/products": "Products",
    "/categories": "Categories",
    "/wishlist": "Wishlist",
    "/account": "Account",
    "/blogs": "Blog",
    "/blog": "Blog",
    "/track-order": "Track Order",
    "/contact": "Contact",
    "/faq": "FAQ",
    "/about": "About",
    "/about-us": "About",
    "/sale": "Sale",
  };
  if (map[path]) return map[path];
  const last = path.split("/").filter(Boolean).pop() || "Page";
  return last
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function buildNavFromFooter(footer) {
  const shop = (footer?.shopLinks || [])
    .filter((l) => l.enabled !== false && (String(l.label || "").trim() || String(l.href || l.url || "").trim()))
    .map((l) => {
      const label = humanizeNavLabel(l.label, l.href || l.url);
      const href = normalizeNavHref(label, l.href || l.url || "/");
      return {
        label,
        href,
        mega: false,
        deals: /deal/i.test(String(label || href)),
      };
    });
  if (shop.length >= 4) return shop;
  return DEFAULT_NAV;
}

function buildMegaCols(footer) {
  const cats = (footer?.categoriesLinks || [])
    .filter((l) => l.enabled !== false && (String(l.label || "").trim() || String(l.href || l.url || "").trim()))
    .map((l) => {
      const label = humanizeNavLabel(l.label, l.href || l.url);
      const href = normalizeNavHref(label, l.href || l.url || "/categories");
      return {
        label,
        href: href === "#" ? "/categories" : href,
      };
    });
  if (cats.length < 3) return DEFAULT_MEGA_COLS;
  const chunk = Math.ceil(cats.length / 3);
  const cols = [];
  for (let i = 0; i < 3; i++) {
    const links = cats.slice(i * chunk, (i + 1) * chunk);
    if (links.length) cols.push({ title: i === 0 ? "Categories" : i === 1 ? "More" : "Shop", links });
  }
  return cols.length ? cols : DEFAULT_MEGA_COLS;
}

/** Derive brand + navigation config from store settings (used during SSR and on the client). */
function deriveHeaderConfig(data) {
  const general = data?.general || {};
  const footer = data?.footer || {};
  const mega = data?.megaMenu || {};

  const logoRaw = general.logo || general.logoUrl || data?.logoUrl || "";
  const logo =
    typeof logoRaw === "string"
      ? logoRaw
      : String(logoRaw?.url || "").trim();

  const brand = {
    storeName: general.storeName || data?.storeName || "CrazzyCars.pk",
    logo,
    phone: general.phone || data?.phone || "",
    email: normalizeStoreEmail(general.email || data?.email || ""),
    showStoreName: general.showStoreName !== false,
  };

  const menuItems = Array.isArray(mega.items) && mega.items.length ? mega.items : null;
  let nav;
  let megaCols;
  if (menuItems) {
    nav = menuItems
      .map((i) => {
        const label = humanizeNavLabel(i.label, i.href || i.url);
        const href = normalizeNavHref(label, i.href || i.url || "/");
        return {
          label,
          href,
          mega: mega.enabled !== false && (i.mega || (i.columns && i.columns.length > 0)),
          deals: Boolean(i.deals) || /deal/i.test(label),
          columns: (i.columns || []).map((c) => ({
            title: c.heading || c.title || "",
            links: (c.links || []).map((l) => {
              const linkLabel = humanizeNavLabel(l.label, l.href || l.url);
              const linkHref = normalizeNavHref(linkLabel, l.href || l.url || "#");
              return {
                label: linkLabel,
                href: linkHref === "#" ? "/shop" : linkHref,
              };
            }),
          })),
        };
      })
      .filter((i) => i.label);
    // Old template mega nav (Exterior/Interior/…) → clean default nav (no fake categories)
    const looksLegacy = nav.some((i) =>
      /^(exterior|interior|lighting|car care)$/i.test(String(i.label || "").trim())
    );
    if (looksLegacy) {
      nav = DEFAULT_NAV;
      megaCols = DEFAULT_MEGA_COLS;
    } else {
      megaCols = DEFAULT_MEGA_COLS;
    }
  } else {
    nav = buildNavFromFooter(footer);
    megaCols = buildMegaCols(footer);
  }

  // Founder page is a trust page — always reachable from the main menu, whatever
  // the admin nav settings contain.
  if (!nav.some((i) => String(i?.href || "").split("?")[0] === "/founder")) {
    nav = [...nav, { label: "Our Story", href: "/founder" }];
  }
  return { brand, nav, megaCols, megaEnabled: mega.enabled !== false };
}

function splitStoreName(name) {
  const n = String(name || "CrazzyCars.pk").trim();
  const parts = n.split(/\s+/);
  if (parts.length <= 1) return { line1: n.toUpperCase(), line2: "" };
  return {
    line1: parts.slice(0, -1).join(" ").toUpperCase(),
    line2: parts[parts.length - 1].toUpperCase(),
  };
}

function useWishlistCount() {
  const [n, setN] = useState(0);
  const read = useCallback(() => {
    const list = readJsonStorage(WISHLIST_KEY, LEGACY_WISHLIST_KEY);
    setN(Array.isArray(list) ? list.length : 0);
  }, []);
  useEffect(() => {
    read();
    return listenDualEvent(WISHLIST_CHANGE_EVENT, LEGACY_WISHLIST_CHANGE_EVENT, read);
  }, [read]);
  return n;
}

function IconAccount() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function IconHeart() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function IconBag() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.35-4.35" />
    </svg>
  );
}

function HeaderAction({ href, onClick, label, icon, badge }) {
  const inner = (
    <>
      <span className="relative flex items-center justify-center" style={{ color: "#111111" }}>
        {icon}
        {badge > 0 ? (
          <span
            className="absolute -right-2 -top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
            style={{ background: "#C41E1E" }}
          >
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </span>
      <span className="text-[11px]" style={{ color: "#6B7280" }}>
        {label}
      </span>
    </>
  );

  const className = "flex flex-col items-center gap-1 transition hover:opacity-80";

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className} aria-label={label}>
        {inner}
      </button>
    );
  }

  // Account/wishlist are low-priority for homepage prefetch and are linked from
  // multiple places (header + mobile nav + footer) — skip auto-prefetch to cut RSC spam.
  const skipPrefetch = href === "/wishlist" || href?.startsWith("/account");
  return (
    <Link href={href} className={className} aria-label={label} prefetch={skipPrefetch ? false : undefined}>
      {inner}
    </Link>
  );
}

export function StoreHeader({ initialCategoryTree = null }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useDocumentSearchParams();
  const { items, setOpen } = useCart();
  const { customer } = useCustomer();
  const ctxSettings = useStoreSettings();
  const wishCount = useWishlistCount();
  const [cartToast, setCartToast] = useState(null);
  const [q, setQ] = useState(() => searchParams?.get("q") || "");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  // null until matchMedia runs — never mount desktop+mobile SearchSuggest together.
  const [isMdUp, setIsMdUp] = useState(null);
  const [mobileSearchTop, setMobileSearchTop] = useState(0);
  const [megaOpen, setMegaOpen] = useState(false);
  const [MegaMenuComp, setMegaMenuComp] = useState(null);
  const [drawerExpanded, setDrawerExpanded] = useState({});
  // Badges read cart/wishlist from localStorage after mount — keep them at 0
  // until then so SSR HTML matches the first client render.
  const [mounted, setMounted] = useState(false);
  // Derive header config synchronously from server-provided settings so SSR
  // and first client render match (no "default brand" flash / hydration diff).
  const hasCtxSettings = ctxSettings && Object.keys(ctxSettings).length > 0;
  const derived = useMemo(() => deriveHeaderConfig(hasCtxSettings ? ctxSettings : {}), [ctxSettings, hasCtxSettings]);
  const [fetched, setFetched] = useState(null);

  const config = hasCtxSettings ? derived : fetched || derived;
  const { brand, nav, megaCols, megaEnabled } = config;

  const [activeMegaItem, setActiveMegaItem] = useState(null);
  const [treeCategories, setTreeCategories] = useState(() => {
    const tree = Array.isArray(initialCategoryTree) ? initialCategoryTree : [];
    // Seed shared client cache during first client render so footer / rails skip a refetch.
    if (typeof window !== "undefined" && tree.length) {
      import("@/lib/fetchCategoryTree").then(({ seedCategoryTree }) => seedCategoryTree(tree));
    }
    return tree;
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(min-width: 768px)");
    const apply = () => {
      setIsMdUp(mq.matches);
      if (mq.matches) setMobileSearchOpen(false);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    setQ(searchParams?.get("q") || "");
  }, [searchParams]);

  useEffect(() => {
    if (Array.isArray(initialCategoryTree) && initialCategoryTree.length) {
      import("@/lib/fetchCategoryTree").then(({ seedCategoryTree }) => {
        seedCategoryTree(initialCategoryTree);
      });
      setTreeCategories(initialCategoryTree);
      return undefined;
    }
    let cancelled = false;
    import("@/lib/fetchCategoryTree")
      .then(({ fetchCategoryTree }) => fetchCategoryTree())
      .then((list) => {
        if (!cancelled) setTreeCategories(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setTreeCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, [initialCategoryTree]);

  useEffect(() => {
    if (hasCtxSettings) return;
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => setFetched(deriveHeaderConfig(data?.data || {})))
      .catch(() => {});
  }, [hasCtxSettings]);

  const cartCount = items.reduce((s, i) => s + (Number(i.quantity) || 1), 0);
  const badgeCart = mounted ? cartCount : 0;
  const badgeWish = mounted ? wishCount : 0;
  const accountHref = customer ? "/account" : "/account/login";
  const { line1, line2 } = splitStoreName(brand.storeName);

  const loadMegaMenu = useCallback(() => {
    if (MegaMenuComp) return Promise.resolve(MegaMenuComp);
    return import("@/components/store/MegaMenu")
      .then((m) => {
        setMegaMenuComp(() => m.default);
        return m.default;
      })
      .catch(() => null);
  }, [MegaMenuComp]);

  const openMega = useCallback(
    (item = null) => {
      if (item) setActiveMegaItem(item);
      void loadMegaMenu().then((Comp) => {
        if (Comp) setMegaOpen(true);
      });
    },
    [loadMegaMenu]
  );

  useEffect(() => {
    setMenuOpen(false);
    setMegaOpen(false);
    setMobileSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const open = () => setMobileSearchOpen(true);
    window.addEventListener("open-mobile-search", open);
    return () => window.removeEventListener("open-mobile-search", open);
  }, []);

  // Lock body scroll while the fixed mobile search sheet is open.
  useEffect(() => {
    if (!mobileSearchOpen || isMdUp) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileSearchOpen, isMdUp]);

  // Lock body scroll while the full-screen mobile nav is open.
  useEffect(() => {
    if (!menuOpen || isMdUp) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen, isMdUp]);

  // Keep the sheet pinned to the visible viewport (iOS keyboard / URL bar).
  useEffect(() => {
    if (!mobileSearchOpen || isMdUp) return undefined;
    const sync = () => {
      const vv = window.visualViewport;
      setMobileSearchTop(vv ? vv.offsetTop : 0);
    };
    sync();
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [mobileSearchOpen, isMdUp]);

  useEffect(() => {
    if (!mobileSearchOpen || isMdUp) return undefined;
    function onKey(e) {
      if (e.key === "Escape") setMobileSearchOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileSearchOpen, isMdUp]);

  useEffect(() => {
    if (!megaOpen) return undefined;
    function onKey(e) {
      if (e.key === "Escape") setMegaOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen]);

  useEffect(() => {
    const onAdded = (e) => {
      // When the product flies into the cart the button already says "Added": keep the icon visible.
      if (!e?.detail?.flying) setCartToast({ message: "Added to cart", id: Date.now() });
    };
    window.addEventListener("cart-item-added", onAdded);
    return () => window.removeEventListener("cart-item-added", onAdded);
  }, []);

  useEffect(() => {
    if (!cartToast) return;
    const t = setTimeout(() => setCartToast(null), 3000);
    return () => clearTimeout(t);
  }, [cartToast]);

  function search(e) {
    e.preventDefault();
    const term = q.trim();
    rememberSearch(term);
    setMobileSearchOpen(false);
    if (term) router.push(`/shop?q=${encodeURIComponent(term)}`);
    else router.push("/shop");
  }

  function submitSearchTerm(term) {
    const t = String(term || q).trim();
    rememberSearch(t);
    setMobileSearchOpen(false);
    if (t) router.push(`/shop?q=${encodeURIComponent(t)}`);
    else router.push("/shop");
  }

  function isNavItemActive(item) {
    const href = String(item?.href || "");
    const [pathPart, query = ""] = href.split("?");
    const path = (pathPart || "/").replace(/\/+$/, "") || "/";
    const current = (pathname || "/").replace(/\/+$/, "") || "/";
    const dealsQ = searchParams?.get("deals");
    const saleQ = searchParams?.get("sale");
    const onDealsPage =
      (current === "/shop" || current === "/products" || current === "/sale") &&
      (dealsQ === "1" || dealsQ === "true" || saleQ === "true" || current === "/sale");

    if (item.deals || /deal/i.test(String(item.label || ""))) {
      return onDealsPage;
    }
    // Don't mark Shop active while viewing Deals
    if (onDealsPage && (path === "/shop" || path === "/products")) {
      return false;
    }
    if (query) {
      if (current !== path) return false;
      const params = new URLSearchParams(query);
      for (const [k, v] of params.entries()) {
        if (searchParams?.get(k) !== v) return false;
      }
      return true;
    }
    if (path === "/") return current === "/";

    // Exact match only for section roots like /categories, /shop, /blogs
    // so parent + child (CATEGORIES + LED LIGHTS) are not both red.
    if (path === "/categories" || path === "/shop" || path === "/products" || path === "/blogs") {
      if (path === "/shop" || path === "/products") {
        return current === "/shop" || current === "/products";
      }
      if (path === "/blogs") {
        return current === "/blogs" || current.startsWith("/blogs/");
      }
      // /categories → active only on the index, not on /categories/[slug]
      return current === "/categories";
    }

    // Specific links (e.g. /categories/led-headlights-bulbs) — exact path only
    return current === path;
  }

  const navLinkClass = (item) => {
    const active = isNavItemActive(item);
    return `store-header-nav-link px-3 py-3 text-sm font-semibold tracking-normal transition-colors ${
      active ? "is-active" : ""
    }`;
  };

  return (
    <header className={`store-site-header${mobileSearchOpen && isMdUp !== true ? " store-header--mobile-search-open" : ""}`}>
      {cartToast ? (
        <div
          role="status"
          style={{
            position: "fixed",
            top: 52,
            right: 16,
            zIndex: 8000,
            background: "#111111",
            color: "#FFFFFF",
            borderRadius: 8,
            fontSize: 13,
            padding: "10px 16px",
            boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
            maxWidth: 320,
            lineHeight: 1.4,
            transition: "opacity 0.3s ease",
          }}
        >
          {cartToast.message}
        </div>
      ) : null}
      {/* Contact lives in site-wide AnnouncementBar (all pages). */}
      {/* Row 1 — main (above nav so search dropdown is never covered) */}
      <div className="relative z-[80] border-b bg-white" style={{ borderColor: "#E5E7EB" }}>
        <div className="store-container store-header-row relative grid h-14 grid-cols-[48px_1fr_88px] items-center md:flex md:h-[72px] md:gap-4">
          <button
            type="button"
            className="relative z-[2] flex h-10 w-10 shrink-0 items-center justify-center justify-self-start md:hidden"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            <span className="text-xl text-[#111111]">☰</span>
          </button>

          <Link
            href="/"
            className="col-start-2 flex min-w-0 max-w-full items-center justify-center justify-self-center leading-none md:col-auto md:mr-0 md:max-w-none md:shrink md:justify-start"
          >
            {brand.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={trimmedLogoUrl(brand.logo)}
                alt={brand.storeName}
                width={148}
                height={40}
                decoding="async"
                fetchPriority="low"
                className="h-10 max-w-[min(148px,42vw)] object-contain md:h-16 md:max-w-[220px]"
                style={{ width: "auto", height: "2.5rem", aspectRatio: "148 / 40", objectFit: "contain" }}
              />
            ) : brand.showStoreName ? (
              <span className="flex min-w-0 flex-col items-center md:items-start">
                <span className="font-heading text-lg font-bold tracking-tight md:text-xl" style={{ color: "#111111" }}>
                  {line1}
                </span>
                {line2 ? (
                  <span className="font-heading text-sm font-normal md:text-base" style={{ color: "#C41E1E" }}>
                    {line2}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="font-heading truncate text-lg font-bold md:text-xl" style={{ color: "#111111" }}>
                {brand.storeName}
              </span>
            )}
          </Link>
          <form onSubmit={search} className="mx-auto hidden max-w-[480px] flex-1 md:block">
            <div className="relative">
              {isMdUp === true ? (
                <LazySearchSuggest
                  value={q}
                  onChange={setQ}
                  onSubmit={submitSearchTerm}
                  placeholder="Search products..."
                  variant="desktop"
                  inputClassName="h-11 w-full rounded-lg border-[1.5px] bg-white pl-4 pr-12 text-base outline-none transition md:text-sm"
                  inputStyle={{ borderColor: "#E5E7EB" }}
                />
              ) : null}
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 z-[81] flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-white"
                style={{ background: "#C41E1E" }}
                aria-label="Search"
              >
                <IconSearch />
              </button>
            </div>
          </form>

          <div className="store-header-desktop-actions ml-auto items-center gap-6">
            <HeaderAction href={accountHref} label="Account" icon={<IconAccount />} badge={0} />
            <HeaderAction href="/wishlist" label="Saved" icon={<IconHeart />} badge={badgeWish} />
            <HeaderAction label="Cart" icon={<IconBag />} badge={badgeCart} onClick={() => setOpen(true)} />
          </div>

          <div className="relative z-[2] col-start-3 flex items-center justify-end gap-0.5 justify-self-end md:hidden">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center"
              aria-label="Search"
              aria-expanded={mobileSearchOpen}
            >
              <IconSearch />
            </button>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="relative flex h-10 w-10 items-center justify-center"
              aria-label="Cart"
            >
              <IconBag />
              {badgeCart > 0 ? (
                <span
                  className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
                  style={{ background: "#C41E1E" }}
                >
                  {badgeCart > 9 ? "9+" : badgeCart}
                </span>
              ) : null}
            </button>
          </div>
        </div>

      </div>

      {/* Fixed mobile search sheet — keeps the field on-screen with keyboard / scroll */}
      {mounted && mobileSearchOpen && isMdUp !== true
        ? createPortal(
            <div className="store-mobile-search-sheet md:hidden" role="dialog" aria-modal="true" aria-label="Search">
              <button
                type="button"
                className="store-mobile-search-sheet__backdrop"
                aria-label="Close search"
                onClick={() => setMobileSearchOpen(false)}
              />
              <div className="store-mobile-search-sheet__panel" style={{ top: mobileSearchTop }}>
                <form onSubmit={search} className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <LazySearchSuggest
                      value={q}
                      onChange={setQ}
                      onSubmit={submitSearchTerm}
                      placeholder="Search products..."
                      autoFocus
                      variant="mobile"
                      inputClassName="h-11 w-full rounded-lg border-[1.5px] bg-white pl-4 pr-12 text-base outline-none"
                      inputStyle={{ borderColor: "#C41E1E", fontSize: 16 }}
                    />
                    <button
                      type="submit"
                      className="absolute right-1 top-1/2 z-[81] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-white"
                      style={{ background: "#C41E1E" }}
                      aria-label="Search"
                    >
                      <IconSearch />
                    </button>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 px-2 text-sm font-semibold text-[#6B7280]"
                    onClick={() => setMobileSearchOpen(false)}
                  >
                    Cancel
                  </button>
                </form>
                {q.trim() ? null : <RecentSearches onPick={submitSearchTerm} />}
              </div>
            </div>,
            document.body
          )
        : null}

      {/* Row 3 — nav (desktop only; class hides before Tailwind loads) */}
      <nav
        className="store-header-desktop-nav relative z-10 border-b-2 bg-white"
        style={{ borderBottomColor: "#C41E1E" }}
        onMouseLeave={() => setMegaOpen(false)}
      >
        <div className="store-container flex items-center gap-1">
          <button
            type="button"
            className="mr-2 flex min-h-11 items-center gap-2 rounded-[var(--radius-btn)] px-3 py-2.5 text-sm font-bold tracking-normal text-white"
            style={{ background: "#C41E1E" }}
            onMouseEnter={() =>
              openMega({ label: "Categories", href: "/categories", mega: true })
            }
            onFocus={() => {
              // Preload only — opening on focus races with Enter (click toggles closed).
              void loadMegaMenu();
            }}
            onClick={() => {
              void loadMegaMenu().then((Comp) => {
                if (!Comp) return;
                setActiveMegaItem({ label: "Categories", href: "/categories", mega: true });
                setMegaOpen((open) => !open);
              });
            }}
            aria-expanded={megaOpen}
            aria-haspopup="true"
          >
            <span aria-hidden>☰</span>
            Shop by category
          </button>
          {nav.map((item) => (
            <div
              key={item.label}
              className="relative"
              onMouseEnter={() => {
                if (megaEnabled && item.mega) openMega(item);
              }}
            >
              <Link
                href={item.href}
                className={navLinkClass(item)}
                aria-current={isNavItemActive(item) ? "page" : undefined}
                onFocus={() => {
                  if (megaEnabled && item.mega) void loadMegaMenu();
                }}
              >
                {item.label}
              </Link>
            </div>
          ))}
        </div>
        <CategoryMegaSsrLinks categories={treeCategories} />
        {megaEnabled && MegaMenuComp ? (
          <MegaMenuComp
            isOpen={megaOpen}
            onClose={() => setMegaOpen(false)}
            initialCategories={treeCategories}
          />
        ) : null}
      </nav>

      {/* Mobile nav — portaled to body so sticky header doesn't clip fixed inset */}
      {mounted && menuOpen && isMdUp !== true
        ? createPortal(
            <div className="store-mobile-nav md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
              <button
                type="button"
                className="store-mobile-nav__backdrop"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
              />
              <aside className="store-mobile-nav__panel">
                <div className="store-mobile-nav__head">
                  <span className="store-mobile-nav__head-spacer" aria-hidden />
                  <Link
                    href="/"
                    className="store-mobile-nav__logo"
                    onClick={() => setMenuOpen(false)}
                  >
                    {brand.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={trimmedLogoUrl(brand.logo)}
                        alt={brand.storeName}
                        width={160}
                        height={40}
                        decoding="async"
                        className="h-10 max-w-[160px] object-contain"
                        style={{ height: 40, width: "auto", maxWidth: 160, aspectRatio: "160 / 40", objectFit: "contain" }}
                      />
                    ) : (
                      <span className="flex flex-col items-center leading-none">
                        <span className="font-heading text-lg font-bold" style={{ color: "#111111" }}>
                          {line1}
                        </span>
                        {line2 ? (
                          <span className="font-heading text-sm" style={{ color: "#C41E1E" }}>
                            {line2}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </Link>
                  <button
                    type="button"
                    className="store-mobile-nav__close"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close"
                  >
                    ×
                  </button>
                </div>
                <nav className="store-mobile-nav__links">
                  {nav.map((item) => (
                    <div key={item.label} className="border-b" style={{ borderColor: "#F3F4F6" }}>
                      {megaEnabled && item.mega ? (
                        <>
                          <button
                            type="button"
                            className="flex w-full items-center justify-between py-2.5 text-left text-sm font-semibold text-[#111111] transition-colors hover:text-[#C41E1E] md:py-4"
                            onClick={() => setDrawerExpanded((s) => ({ ...s, [item.label]: !s[item.label] }))}
                          >
                            {item.label}
                            <span className="text-[#9CA3AF]">{drawerExpanded[item.label] ? "−" : "+"}</span>
                          </button>
                          {drawerExpanded[item.label] ? (
                            <ul className="pb-3 pl-3">
                              {treeCategories.length
                                ? treeCategories.map((cat) => (
                                    <li key={String(cat._id)}>
                                      <Link
                                        href={`/categories/${cat.slug}`}
                                        className="block py-2 text-sm font-semibold text-[#111111] transition-colors hover:text-[#C41E1E]"
                                        onClick={() => setMenuOpen(false)}
                                      >
                                        {cat.name}
                                      </Link>
                                      {(cat.children || []).map((sub) => (
                                        <Link
                                          key={String(sub._id)}
                                          href={`/categories/${sub.slug}`}
                                          className="block py-1.5 pl-3 text-sm text-[#6B7280] transition-colors hover:text-[#C41E1E]"
                                          onClick={() => setMenuOpen(false)}
                                        >
                                          {sub.name}
                                        </Link>
                                      ))}
                                    </li>
                                  ))
                                : (item.columns?.length ? item.columns : megaCols)
                                    .flatMap((c) => c.links)
                                    .map((l) => (
                                      <li key={l.label}>
                                        <Link
                                          href={l.href}
                                          className="block py-2 text-sm text-[#6B7280] transition-colors hover:text-[#C41E1E]"
                                          onClick={() => setMenuOpen(false)}
                                        >
                                          {l.label}
                                        </Link>
                                      </li>
                                    ))}
                            </ul>
                          ) : null}
                        </>
                      ) : (
                        <Link
                          href={item.href}
                          className={`block py-2.5 text-sm font-semibold uppercase transition-colors md:py-4 ${
                            isNavItemActive(item) ? "text-[#C41E1E]" : "text-[#111111] hover:text-[#C41E1E]"
                          }`}
                          aria-current={isNavItemActive(item) ? "page" : undefined}
                          onClick={() => setMenuOpen(false)}
                        >
                          {item.label}
                        </Link>
                      )}
                    </div>
                  ))}
                </nav>
                <div className="store-mobile-nav__foot">
                  <Link href={accountHref} prefetch={false} className="block py-2 text-sm text-[#6B7280]" onClick={() => setMenuOpen(false)}>
                    Account
                  </Link>
                  <Link href="/wishlist" prefetch={false} className="block py-2 text-sm text-[#6B7280]" onClick={() => setMenuOpen(false)}>
                    Saved items
                  </Link>
                </div>
              </aside>
            </div>,
            document.body
          )
        : null}
    </header>
  );
}

export default StoreHeader;
