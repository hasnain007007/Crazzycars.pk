"use client";

import Link from "next/link";
import { useState } from "react";
import { formatYearRange, vehicleCompatibilityFromProduct } from "@/lib/vehicleCompatibility";
import { carLinkForFitmentRow } from "@/lib/seo/carLinkMatch";
import { customerFitmentLabel } from "@/lib/fitmentLabels";

export function VehicleCompatibilitySection({ product, carLinks = [] }) {
  const vc = vehicleCompatibilityFromProduct(product);
  const [expanded, setExpanded] = useState(false);
  const links = Array.isArray(carLinks) ? carLinks : [];
  const fitLabel = customerFitmentLabel(vc.fitmentType);

  if (vc.fitmentType === "universal") {
    return (
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-4">
        <h3 className="text-sm font-bold text-[#111111]">Vehicle Compatibility</h3>
        <p className="mt-2 flex items-center gap-2 text-sm text-emerald-700">
          <span aria-hidden>✅</span>
          <span className="font-semibold">{fitLabel}</span>
        </p>
        <p className="mt-1 text-sm text-[#555555]">
          {vc.universalNote || "This product fits all car makes and models"}
        </p>
      </div>
    );
  }

  if (vc.fitmentType === "semi-universal") {
    const shown = expanded ? vc.vehicles : vc.vehicles.slice(0, 5);
    return (
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-4">
        <h3 className="text-sm font-bold text-[#111111]">Vehicle Compatibility</h3>
        <p className="mt-2 flex items-center gap-2 text-sm text-amber-800">
          <span aria-hidden>⚡</span>
          <span className="font-semibold">{fitLabel}</span>
        </p>
        {vc.universalNote ? (
          <p className="mt-1 text-sm text-[#555555]">{vc.universalNote}</p>
        ) : null}
        {vc.vehicles.length ? (
          <>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[#5F5F5F]">
              Exceptions
            </p>
            <FitmentTable rows={shown} carLinks={links} />
            <ShopByCarLinks links={links} />
            {vc.vehicles.length > 5 ? (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="mt-2 text-sm font-medium text-[#C41E1E]"
              >
                {expanded ? "Show less ▲" : `Show all ${vc.vehicles.length} exceptions ▼`}
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    );
  }

  const rows = expanded ? vc.vehicles : vc.vehicles.slice(0, 5);
  if (!vc.vehicles.length) {
    if (links.length) {
      return (
        <div className="rounded-lg border border-[#E5E5E5] bg-white p-4">
          <h3 className="text-sm font-bold text-[#111111]">Vehicle Compatibility</h3>
          <p className="mt-2 text-sm text-[#555555]">
            Check fitment for your car below, or WhatsApp 03284010007 with make, model and year.
          </p>
          <ShopByCarLinks links={links} />
        </div>
      );
    }
    return (
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-4">
        <h3 className="text-sm font-bold text-[#111111]">Vehicle Compatibility</h3>
        <p className="mt-2 text-sm text-[#555555]">
          Confirm make, model and year on WhatsApp before ordering — 03284010007.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[#E5E5E5] bg-white p-4">
      <h3 className="text-sm font-bold text-[#111111]">Vehicle Compatibility</h3>
      <p className="mt-2 flex items-center gap-2 text-sm text-emerald-800">
        <span aria-hidden>✓</span>
        <span className="font-semibold">{fitLabel}</span>
      </p>
      <div className="mt-3 overflow-x-auto">
        <FitmentTable rows={rows} carLinks={links} />
      </div>
      <ShopByCarLinks links={links} />
      {vc.vehicles.length > 5 ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 text-sm font-medium text-[#C41E1E]"
        >
          {expanded ? "Show less ▲" : `Show all ${vc.vehicles.length} vehicles ▼`}
        </button>
      ) : null}
    </div>
  );
}

function ShopByCarLinks({ links }) {
  if (!links?.length) return null;
  return (
    <div className="mt-3 space-y-1.5 text-sm text-[#555555]">
      {links.map((link) => (
        <p key={link.slug} className="m-0">
          <Link
            href={link.href || `/cars/${link.slug}`}
            className="font-semibold text-[#C41E1E] underline-offset-2 hover:underline"
          >
            More for {link.label}
          </Link>
        </p>
      ))}
    </div>
  );
}

function FitmentTable({ rows, carLinks = [] }) {
  return (
    <table className="min-w-[320px] w-full text-left text-sm">
      <thead>
        <tr className="border-b border-[#EEEEEE] text-xs text-[#5F5F5F]">
          <th className="py-2 pr-3 font-semibold">Make</th>
          <th className="py-2 pr-3 font-semibold">Model</th>
          <th className="py-2 pr-3 font-semibold">Years</th>
          <th className="py-2 font-semibold">Body</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const car = carLinkForFitmentRow(row, carLinks);
          return (
            <tr key={row._id || `${row.make}-${row.model}-${i}`} className="border-b border-[#F3F4F6]">
              <td className="py-2 pr-3 text-[#111111]">{row.make || "—"}</td>
              <td className="py-2 pr-3 text-[#111111]">
                {car ? (
                  <Link
                    href={car.href || `/cars/${car.slug}`}
                    className="font-medium text-[#C41E1E] underline-offset-2 hover:underline"
                  >
                    {row.model || "All"}
                  </Link>
                ) : (
                  row.model || "All"
                )}
              </td>
              <td className="py-2 pr-3 text-[#555555]">{formatYearRange(row)}</td>
              <td className="py-2 text-[#555555]">{row.bodyStyle || "All"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
