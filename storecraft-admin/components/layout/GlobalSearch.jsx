/**
 * Top-bar search (Shopify-style): type once, pick where to look. Ctrl/⌘ K focuses it.
 * Hands the text to the list page's own search box via `?q=` + an event (useAdminSearchSeed).
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { ADMIN_SEARCH_EVENT } from "@/lib/useAdminSearchSeed";

const TARGETS = [
  { key: "orders", path: "/orders", label: "Orders", hint: "order number, phone, name or tracking ID" },
  { key: "products", path: "/catalog/products", label: "Products", hint: "name, article number or SKU" },
  { key: "customers", path: "/customers", label: "Customers", hint: "name, phone or email" },
];

function defaultTarget(pathname) {
  const i = TARGETS.findIndex((t) => pathname === t.path || pathname.startsWith(`${t.path}/`));
  return i < 0 ? 0 : i;
}

export function GlobalSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    const id = setTimeout(() => setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), 0);
    function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    function onDoc(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDoc);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDoc);
    };
  }, []);

  function go(i) {
    const text = q.trim();
    if (!text) return;
    const t = TARGETS[i];
    const url = `${t.path}?q=${encodeURIComponent(text)}`;
    if (pathname === t.path) router.replace(url);
    else router.push(url);
    window.dispatchEvent(new CustomEvent(ADMIN_SEARCH_EVENT, { detail: { q: text } }));
    setOpen(false);
    inputRef.current?.blur();
  }

  const show = open && q.trim().length > 0;

  return (
    <div ref={wrapRef} className="relative hidden w-full max-w-[440px] sm:block">
      <label htmlFor="admin-global-search" className="sr-only">
        Search orders, products and customers
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
        strokeWidth={2}
      />
      <input
        id="admin-global-search"
        ref={inputRef}
        type="search"
        autoComplete="off"
        value={q}
        placeholder="Search orders, products, customers"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(defaultTarget(pathname));
        }}
        onFocus={() => {
          setOpen(true);
          setActive(defaultTarget(pathname));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % TARGETS.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a + TARGETS.length - 1) % TARGETS.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(active);
          } else if (e.key === "Escape") {
            setOpen(false);
            e.currentTarget.blur();
          }
        }}
        role="combobox"
        aria-expanded={show}
        aria-controls="admin-global-search-list"
        aria-activedescendant={show ? `admin-search-opt-${active}` : undefined}
        className="h-9 w-full rounded-lg border border-transparent bg-slate-100 pr-14 pl-9 text-[13px] text-slate-900 placeholder:text-slate-500 transition-colors outline-none hover:bg-slate-200/70 focus:border-slate-300 focus:bg-white focus:ring-2 focus:ring-[#257de0]/25 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:bg-slate-700/70 dark:focus:border-slate-600 dark:focus:bg-slate-900 [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-slate-300 bg-white px-1.5 py-px font-sans text-[10.5px] font-medium text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400">
        {isMac ? "⌘ K" : "Ctrl K"}
      </kbd>
      {show ? (
        <ul
          id="admin-global-search-list"
          role="listbox"
          className="absolute top-[calc(100%+6px)] right-0 left-0 z-30 m-0 list-none overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)] dark:border-slate-700 dark:bg-slate-900"
        >
          {TARGETS.map((t, i) => (
            <li
              key={t.key}
              id={`admin-search-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                go(i);
              }}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13px] ${
                i === active ? "bg-slate-100 dark:bg-slate-800" : ""
              }`}
            >
              <span className="min-w-0 truncate text-slate-900 dark:text-slate-100">
                <span className="font-semibold">{t.label}</span>
                <span className="text-slate-500 dark:text-slate-400"> matching “{q.trim()}”</span>
              </span>
              <span className="hidden shrink-0 text-[11.5px] text-slate-400 md:inline">{t.hint}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
