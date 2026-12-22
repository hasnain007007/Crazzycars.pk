/**
 * Fixed admin sidebar with grouped navigation, profile footer, and logout.
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getAdminSettings } from "@/lib/adminSettingsCache";

/** Optional `cap` — item hidden unless /api/auth/me capabilities include it. */
const NAV = [
  {
    label: "Main",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "home" },
      { href: "/live", label: "Live view", icon: "globe" },
    ],
  },
  {
    label: "Catalog",
    items: [
      { href: "/catalog/categories", label: "Categories", icon: "folder", cap: "canManageCatalog" },
      { href: "/car-catalog", label: "Car catalog", icon: "car", cap: "canManageCatalog" },
      { href: "/catalog/products", label: "Products", icon: "cube", cap: "canManageCatalog" },
      { href: "/product-options", label: "Product options", icon: "sliders", cap: "canManageCatalog" },
      { href: "/reviews", label: "Reviews", icon: "star", cap: "canManageContent" },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/orders", label: "Orders", icon: "cart", cap: "canViewOrders" },
      { href: "/delivery-problems", label: "Delivery problems", icon: "truck", cap: "canViewOrders" },
      { href: "/abandoned-carts", label: "Abandoned carts", icon: "cart", cap: "canManageOrders" },
      { href: "/invoices", label: "Invoices", icon: "invoice", cap: "canManageOrders" },
      { href: "/accounts/receive", label: "Receive payment", icon: "cash", cap: "canManageOrders" },
      { href: "/accounts/ledger", label: "Account ledger", icon: "chartLine", cap: "canManageOrders" },
      { href: "/customers", label: "Customers", icon: "users", cap: "canManageCustomers" },
      { href: "/coupons", label: "Coupons", icon: "tag", cap: "canManageCoupons" },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/blog-manager", label: "Blog", icon: "doc", cap: "canManageContent" },
      { href: "/car-pages", label: "Car pages", icon: "page", cap: "canManageContent" },
      { href: "/pages", label: "Pages", icon: "page", cap: "canManageContent" },
      { href: "/featured-media", label: "Featured media", icon: "playCircle", cap: "canManageContent" },
      { href: "/banners", label: "Banners", icon: "image", cap: "canManageContent" },
      { href: "/social", label: "Social posts", icon: "image", cap: "canManageContent" },
    ],
  },
  {
    label: "Store",
    items: [
      { href: "/shipping", label: "Shipping", icon: "shippingEmoji", cap: "canManageOrders" },
      { href: "/postex", label: "PostEx", icon: "truck", cap: "canManageOrders" },
      { href: "/runcourier", label: "Run Courier", icon: "truck", cap: "canManageOrders" },
      { href: "/redirects", label: "Redirects", icon: "arrow", cap: "canManageSettings" },
    ],
  },
  {
    label: "Reports",
    items: [
      { href: "/finance", label: "Finance", icon: "cash", cap: "canViewFinancials" },
      { href: "/reports/stock", label: "Stock report", icon: "chartBar", cap: "canManageInventory" },
      { href: "/reports/sales", label: "Sales report", icon: "chartLine", cap: "canViewFinancials" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/users", label: "Users", icon: "shield", cap: "canManageUsers" },
      { href: "/activity-log", label: "Activity log", icon: "clock", cap: "canManageUsers" },
      { href: "/website-check", label: "Website check", icon: "check", cap: "canManageSettings" },
      { href: "/settings", label: "Settings", icon: "cog", cap: "canManageSettings" },
    ],
  },
];

function roleLabel(role) {
  const map = {
    owner: "Owner",
    manager: "Manager",
    staff: "Staff",
    viewer: "Viewer",
    superadmin: "Owner",
    admin: "Manager",
    editor: "Staff",
  };
  return map[role] || role || "Admin";
}

function filterNavByCaps(capabilities) {
  const caps = Array.isArray(capabilities) ? capabilities : [];
  const has = (cap) => !cap || caps.includes(cap);
  return NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => has(item.cap)),
  })).filter((group) => group.items.length > 0);
}

function Icon({ name }) {
  const common = "h-5 w-5 shrink-0";
  const svgProps = { className: common, fill: "none", viewBox: "0 0 24 24", width: 20, height: 20, "aria-hidden": true };
  switch (name) {
    case "home":
      return (
        <svg {...svgProps} strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
        </svg>
      );
    case "globe":
      return (
        <svg {...svgProps} strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
        </svg>
      );
    case "folder":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
        </svg>
      );
    case "car":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3.75h7.5M4.5 9.75h15M6 15.75h.008M18 15.75h.008M5.25 9.75l1.5-4.5h10.5l1.5 4.5M7.5 15.75a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0zm9 0a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0z" />
        </svg>
      );
    case "cube":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
        </svg>
      );
    case "cart":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
        </svg>
      );
    case "invoice":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      );
    case "cash":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
        </svg>
      );
    case "ledger":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
        </svg>
      );
    case "users":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
        </svg>
      );
    case "star":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
        </svg>
      );
    case "tag":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
        </svg>
      );
    case "doc":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      );
    case "layers":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0l-5.571 3-5.571-3" />
        </svg>
      );
    case "page":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      );
    case "image":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3A1.5 1.5 0 001.5 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008H12V8.25z" />
        </svg>
      );
    case "playCircle":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.91 11.672a.375.375 0 010 .656l-5.603 3.113a.375.375 0 01-.557-.328V8.887c0-.286.307-.466.557-.327l5.603 3.112z" />
        </svg>
      );
    case "sliders":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.375m-13.5 0H7.5m0 0V3.375m0 16.5V18" />
        </svg>
      );
    case "shippingEmoji":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="1" y="3" width="15" height="13" rx="1" />
          <path d="M16 8h4l3 5v4h-7V8z" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      );
    case "truck":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375A1.125 1.125 0 012.25 17.625V9.75A2.25 2.25 0 014.5 7.5h7.875A2.25 2.25 0 0114.25 9.75v6.375c0 .621-.504 1.125-1.125 1.125H3.375zM8.25 5.25h9M12 5.25V3m0 2.25H9.75m2.25 0h2.25M9 12h3.75" />
        </svg>
      );
    case "arrow":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
        </svg>
      );
    case "chartBar":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
        </svg>
      );
    case "chartLine":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.5h6L10.5 6h3L16.5 18h3L21 10.5" />
        </svg>
      );
    case "shield":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
        </svg>
      );
    case "clock":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case "check":
      return (
        <svg {...svgProps} strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case "cog":
      return (
        <svg className={common} width={20} height={20} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.723 6.723 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    default:
      return <span className={common} />;
  }
}

function isActive(pathname, href) {
  if (href === "/dashboard") return pathname === "/dashboard";

  // Orders: list + /orders/[id] only — never /orders/new (invoice flow)
  if (href === "/orders") {
    if (pathname === "/orders") return true;
    if (pathname.startsWith("/orders/new")) return false;
    return /^\/orders\/[^/]+$/.test(pathname);
  }

  // Invoices: list + /invoices/new + detail
  if (href === "/invoices") {
    return pathname === "/invoices" || pathname.startsWith("/invoices/");
  }

  if (href === "/accounts/receive" || href === "/accounts/ledger") {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ mobileOpen, onClose }) {
  const pathname = usePathname();
  const [displayName, setDisplayName] = useState("");
  const [displayRole, setDisplayRole] = useState("");
  const [capabilities, setCapabilities] = useState(null);
  const [stockAlertTotal, setStockAlertTotal] = useState(0);
  /** Abandoned carts with a phone that nobody has messaged yet (sidebar badge). */
  const [cartFollowUps, setCartFollowUps] = useState(0);
  /** Orders waiting on us: customer to confirm + ready to send (sidebar badge, like Shopify). */
  const [ordersToAct, setOrdersToAct] = useState({ total: 0, toConfirm: 0, toShip: 0 });
  /** Customer reviews waiting for approval (sidebar badge). */
  const [reviewsPending, setReviewsPending] = useState(0);
  const [storeSettings, setStoreSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json.success && json.user) {
          setDisplayName(json.user.name || json.user.email || "");
          setDisplayRole(roleLabel(json.user.role));
          setCapabilities(Array.isArray(json.user.capabilities) ? json.user.capabilities : []);
        }
      } catch {
        /* keep defaults */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await getAdminSettings();
        if (!cancelled && next) setStoreSettings(next);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setSettingsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch("/api/stock-alerts/count", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json.success) setStockAlertTotal(Number(json.total) || 0);
      } catch {
        /* ignore */
      }
    }
    async function pollOrders() {
      try {
        const res = await fetch("/api/orders/badge", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json.success) {
          setOrdersToAct({
            total: Number(json.total) || 0,
            toConfirm: Number(json.toConfirm) || 0,
            toShip: Number(json.toShip) || 0,
          });
        }
      } catch {
        /* ignore */
      }
    }
    async function pollCarts() {
      try {
        const res = await fetch("/api/abandoned-carts/count", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json.success) setCartFollowUps(Number(json.toFollowUp) || 0);
      } catch {
        /* ignore */
      }
    }
    async function pollReviews() {
      try {
        const res = await fetch("/api/reviews/badge", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json.success) setReviewsPending(Number(json.pending) || 0);
      } catch {
        /* ignore */
      }
    }
    poll();
    pollCarts();
    pollOrders();
    pollReviews();
    const t = setInterval(() => {
      poll();
      pollCarts();
      pollOrders();
      pollReviews();
    }, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    window.location.href = "/login";
  }, []);
  const storeName = storeSettings?.storeName || process.env.NEXT_PUBLIC_STORE_NAME || 'Crazzycars.pk';
  const logoUrl = storeSettings?.logoUrl || "";

  return (
    <aside
      style={{ width: 220 }}
      className={[
        "fixed left-0 top-0 z-40 flex h-screen h-[100dvh] w-[220px] flex-col border-r border-[#e3e3e3] bg-[#f4f4f5] transition-transform print:hidden dark:border-[#2e3033] dark:bg-[#161718]",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        "md:translate-x-0",
      ].join(" ")}
    >
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-[#e5e7eb] px-4 dark:border-slate-800">
        {settingsLoading && !storeSettings ? (
          <div className="h-9 w-full animate-pulse rounded-md bg-slate-200 dark:bg-slate-700" />
        ) : logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={storeName}
            width={36}
            height={36}
            className="h-9 w-auto max-w-[36px] rounded object-contain"
            style={{ maxHeight: 36, maxWidth: 36, width: "auto", height: "auto", objectFit: "contain" }}
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--a-solid)] text-xs font-bold text-white">
            CC
          </div>
        )}
        {settingsLoading && !storeSettings ? null : (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#111827] dark:text-white">{storeName}</p>
            <p className="truncate text-xs text-[#6b7280]">Admin</p>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {(capabilities == null ? NAV : filterNavByCaps(capabilities)).map((section) => (
          <div key={section.label} className="mb-3">
            <p className="px-2 pb-1 text-[11.5px] font-semibold text-[#8a8a8a] dark:text-slate-500">
              {section.label}
            </p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => onClose()}
                      className={[
                        "flex items-center gap-2 rounded-lg px-2 py-[7px] text-[13px] font-medium transition-colors [&_svg]:h-[18px] [&_svg]:w-[18px]",
                        active
                          ? "bg-white font-semibold text-[#111] shadow-[0_1px_0_rgba(0,0,0,0.06),0_0_0_1px_rgba(0,0,0,0.06)] dark:bg-[#2a2c2f] dark:text-white dark:shadow-none [&_svg]:text-[#111] dark:[&_svg]:text-white"
                          : "text-[#303030] hover:bg-black/[0.045] dark:text-slate-300 dark:hover:bg-slate-800/70 [&_svg]:text-[#5c5f62] dark:[&_svg]:text-slate-400",
                      ].join(" ")}
                    >
                      <Icon name={item.icon} />
                      <span className="truncate">{item.label}</span>
                      {item.href === "/reports/stock" && stockAlertTotal > 0 ? (
                        <span
                          className="ml-auto h-2 w-2 shrink-0 rounded-full bg-amber-400 ring-2 ring-white dark:ring-slate-900"
                          title="Low or out of stock items"
                          aria-hidden
                        />
                      ) : null}
                      {item.href === "/orders" && ordersToAct.total > 0 ? (
                        <span
                          className="ml-auto inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-md bg-black/[0.07] px-1.5 text-[11px] font-semibold leading-5 text-[#303030] tabular-nums dark:bg-white/10 dark:text-slate-200"
                          title={`${ordersToAct.toConfirm} to confirm, ${ordersToAct.toShip} ready to send`}
                        >
                          {ordersToAct.total > 99 ? "99+" : ordersToAct.total}
                        </span>
                      ) : null}
                      {item.href === "/reviews" && reviewsPending > 0 ? (
                        <span
                          className="ml-auto inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-md bg-black/[0.07] px-1.5 text-[11px] font-semibold leading-5 text-[#303030] tabular-nums dark:bg-white/10 dark:text-slate-200"
                          title={`${reviewsPending} review${reviewsPending === 1 ? "" : "s"} waiting for approval`}
                        >
                          {reviewsPending > 99 ? "99+" : reviewsPending}
                        </span>
                      ) : null}
                      {item.href === "/abandoned-carts" && cartFollowUps > 0 ? (
                        <span
                          className="ml-auto inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-md bg-black/[0.07] px-1.5 text-[11px] font-semibold leading-5 text-[#303030] tabular-nums dark:bg-white/10 dark:text-slate-200"
                          title={`${cartFollowUps} abandoned cart${cartFollowUps === 1 ? "" : "s"} with a phone to follow up on WhatsApp`}
                        >
                          {cartFollowUps > 99 ? "99+" : cartFollowUps}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[#e3e3e3] p-2 dark:border-slate-800">
        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
          <span
            aria-hidden
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--a-solid)] text-[11px] font-semibold text-white"
          >
            {String(displayName || "")
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || "")
              .join("")}
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-[13px] font-medium text-[#111827] dark:text-white">{displayName}</p>
            <p className="m-0 truncate text-[11.5px] text-[#6b7280] dark:text-slate-400">{displayRole}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Log out"
            aria-label="Log out"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#5c5f62] hover:bg-black/[0.06] hover:text-[#111] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}
