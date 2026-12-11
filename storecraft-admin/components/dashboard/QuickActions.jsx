"use client";

import Link from "next/link";
import { FileText, PackagePlus, Zap } from "lucide-react";

/**
 * Walk-in sales are Invoices first — they do not create an Order until staff
 * converts on the invoice (create-order). Keep that explicit in operator copy.
 */
const actions = [
  {
    href: "/invoices/new",
    label: "New Sale",
    icon: Zap,
    sub: "Walk-in invoice for counter / WhatsApp sales",
    className: "bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-[0_10px_24px_-12px_rgba(5,150,105,.9)]",
  },
  {
    href: "/catalog/products/new",
    label: "Add Product",
    icon: PackagePlus,
    sub: "Add to catalog",
    className: "bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-[0_10px_24px_-12px_rgba(234,88,12,.9)]",
  },
  {
    href: "/invoices",
    label: "Invoices",
    icon: FileText,
    sub: "PDFs, payments — convert to Order when shipping",
    className: "bg-gradient-to-br from-slate-800 to-slate-950 text-white shadow-[0_10px_24px_-12px_rgba(15,23,42,.9)] dark:from-slate-200 dark:to-slate-400 dark:text-slate-900",
  },
];

export function QuickActions() {
  return (
    <div className="dash-card p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Quick actions</h3>
      <p className="text-xs text-slate-400">Jump into daily work</p>
      <div className="mt-4 flex flex-col gap-2.5">
        {actions.map((a) => (
          <Link
            key={a.label}
            href={a.href}
            className={`group flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-bold transition hover:-translate-y-0.5 hover:brightness-110 ${a.className}`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <a.icon size={17} strokeWidth={2.3} />
            </span>
            <span className="min-w-0">
              {a.label}
              <span className="mt-0.5 block truncate text-[10.5px] font-medium opacity-80">{a.sub}</span>
            </span>
            <span className="ml-auto opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden>
              →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
