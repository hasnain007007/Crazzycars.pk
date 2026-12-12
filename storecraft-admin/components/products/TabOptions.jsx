/**
 * Product editor — Pricing (price, sale, cost, profit, sale dates) and Shipping (weight, bulky, estimate).
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { computeProductSaleState } from "@/lib/productSale";
import { computeShippingForZone, pickShippingZone } from "@/lib/shippingZoneWeight";
import { formatAdminPrice } from "@/lib/currency";
import { validateProductPricing } from "@/lib/productPriceRules";
import { toDatetimeLocalValue } from "@/lib/datetimeLocal";
import { bulkyFeePkr, formatPkrAmount, standardFeePkr } from "@/lib/storePolicyDefaults";
import { editorFieldClass, editorHelpClass, editorLabelClass, SwitchRow } from "./EditorCard";

const WEIGHT_UNIT_OPTIONS = [
  { value: "g", label: "g" },
  { value: "kg", label: "kg" },
  { value: "lb", label: "lb" },
  { value: "oz", label: "oz" },
];

function toKg(value, unit) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const u = String(unit || "g").toLowerCase();
  if (u === "g") return n / 1000;
  if (u === "lb") return n * 0.45359237;
  if (u === "oz") return n * 0.0283495231;
  return n;
}

function MoneyInput({ id, value, onChange, placeholder = "0", step = "1", invalid = false }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#616161]">Rs</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        className={`${editorFieldClass} pl-9 tabular-nums ${invalid ? "border-red-500 focus:border-red-500" : ""}`}
      />
    </div>
  );
}

function ReadOnlyFigure({ label, value, tone }) {
  return (
    <div>
      <span className={editorLabelClass}>{label}</span>
      <div
        className={`flex h-9 items-center rounded-lg border border-dashed border-[#d4d4d8] bg-[#fafafa] px-3 text-sm tabular-nums ${
          tone === "bad" ? "text-red-700" : tone === "good" ? "text-emerald-700" : "text-[#616161]"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

export function PriceFields({ form, updateFormData }) {
  const saleState = useMemo(() => computeProductSaleState(form.pricing), [form.pricing]);
  const sched = form.pricing?.saleSchedule || { enabled: false, startDate: "", endDate: "" };
  const setPricing = (patch) => updateFormData("pricing", { ...form.pricing, ...patch });
  const setSchedule = (patch) => setPricing({ saleSchedule: { ...sched, ...patch } });

  const pctOff = useMemo(() => {
    const r = Number(form.pricing.regularPrice);
    const s = saleState.effectiveSalePrice;
    if (!Number.isFinite(r) || r <= 0 || s == null || !Number.isFinite(s) || s >= r) return null;
    return Math.round(((r - s) / r) * 100);
  }, [form.pricing.regularPrice, saleState.effectiveSalePrice]);

  const marginInfo = useMemo(() => {
    const regular = Number(form.pricing.regularPrice);
    const sale = saleState.effectiveSalePrice;
    const sell =
      sale != null && Number.isFinite(sale) && sale > 0 && sale < regular
        ? sale
        : Number.isFinite(regular) && regular > 0
          ? regular
          : null;
    // A blank cost is stored as 0, so 0 means "not entered" — don't claim a 100% margin.
    const cost = Number(form.pricing.costPerItem);
    if (sell == null || !Number.isFinite(cost) || cost <= 0) {
      return { profit: null, marginPct: null };
    }
    const profit = Math.round((sell - cost) * 100) / 100;
    const marginPct = sell > 0 ? Math.round(((sell - cost) / sell) * 1000) / 10 : null;
    return { profit, marginPct };
  }, [form.pricing.regularPrice, form.pricing.costPerItem, saleState.effectiveSalePrice]);

  const priceIssue = (() => {
    const rp = form.pricing?.regularPrice;
    if (rp === "" || rp === null || rp === undefined) return "";
    const sp = form.pricing?.salePrice;
    const check = validateProductPricing({
      regularPrice: rp,
      salePrice: sp === "" || sp === null || sp === undefined ? null : sp,
    });
    return check.ok ? "" : check.error;
  })();

  const tone = marginInfo.profit == null ? undefined : marginInfo.profit < 0 ? "bad" : "good";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-5">
        <div>
          <label htmlFor="p-price" className={editorLabelClass}>
            Price <span className="text-red-600">*</span>
          </label>
          <MoneyInput
            id="p-price"
            value={form.pricing.regularPrice}
            onChange={(v) => setPricing({ regularPrice: v })}
          />
        </div>
        <div>
          <label htmlFor="p-sale" className={editorLabelClass}>
            Sale price{" "}
            {pctOff != null && !priceIssue ? (
              <span className="font-semibold text-emerald-700">· {pctOff}% off</span>
            ) : (
              <span className="font-normal text-[#8a8a8a]">(optional)</span>
            )}
          </label>
          <MoneyInput
            id="p-sale"
            value={form.pricing.salePrice}
            onChange={(v) => setPricing({ salePrice: v })}
            placeholder="No sale"
            invalid={Boolean(priceIssue)}
          />
        </div>
        <div>
          <label htmlFor="p-cost" className={editorLabelClass}>
            Cost per item
          </label>
          <MoneyInput
            id="p-cost"
            step="0.01"
            value={form.pricing.costPerItem}
            onChange={(v) => setPricing({ costPerItem: v })}
          />
        </div>
        <ReadOnlyFigure
          label="Profit"
          tone={tone}
          value={marginInfo.profit == null ? "—" : formatAdminPrice(marginInfo.profit)}
        />
        <ReadOnlyFigure
          label="Margin"
          tone={tone}
          value={marginInfo.marginPct == null ? "—" : `${marginInfo.marginPct}%`}
        />
      </div>

      {priceIssue ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {priceIssue} Not saved yet — autosave starts again once this is fixed.
        </p>
      ) : (
        <p className={editorHelpClass}>
          Customers pay the sale price when it is lower than the price. Add what the item costs you to see profit — cost never
          shows on the website.
        </p>
      )}

      <div className="border-t border-[#ebebeb] pt-1">
        <SwitchRow
          label="Run the sale between two dates"
          help="Off: the sale price is used all the time. On: only between the dates below."
          checked={Boolean(sched.enabled)}
          onChange={(v) => setSchedule({ enabled: v })}
        />
        {sched.enabled ? (
          <div className="grid gap-4 pb-1 sm:grid-cols-2 xl:max-w-2xl">
            <div>
              <label htmlFor="p-sale-start" className={editorLabelClass}>
                Sale starts
              </label>
              <input
                id="p-sale-start"
                type="datetime-local"
                value={
                  typeof sched.startDate === "string" && sched.startDate.includes("T")
                    ? sched.startDate
                    : toDatetimeLocalValue(sched.startDate)
                }
                onChange={(e) => setSchedule({ startDate: e.target.value })}
                className={editorFieldClass}
              />
            </div>
            <div>
              <label htmlFor="p-sale-end" className={editorLabelClass}>
                Sale ends
              </label>
              <input
                id="p-sale-end"
                type="datetime-local"
                value={
                  typeof sched.endDate === "string" && sched.endDate.includes("T")
                    ? sched.endDate
                    : toDatetimeLocalValue(sched.endDate)
                }
                onChange={(e) => setSchedule({ endDate: e.target.value })}
                className={editorFieldClass}
              />
            </div>
            {saleState.saleBadge ? (
              <p className="sm:col-span-2">
                <span
                  className={`adm-badge ${
                    saleState.saleBadge === "active"
                      ? "adm-badge-ok"
                      : saleState.saleBadge === "scheduled"
                        ? "adm-badge-info"
                        : ""
                  }`}
                >
                  {saleState.saleBadge === "active"
                    ? "Sale running now"
                    : saleState.saleBadge === "scheduled"
                      ? "Sale scheduled"
                      : "Sale ended"}
                </span>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ShippingFields({ form, setForm, updateFormData }) {
  const [activeZones, setActiveZones] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/shipping?status=active", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json?.success) setActiveZones(Array.isArray(json.zones) ? json.zones : []);
      } catch {
        if (!cancelled) setActiveZones([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const previewZone =
    pickShippingZone(activeZones, "Pakistan", "") ||
    activeZones.find((z) => Array.isArray(z.weightRanges) && z.weightRanges.length) ||
    activeZones[0] ||
    null;
  const baseWeightKg = toKg(form.inventory?.weight, form.inventory?.weightUnit);
  const hasWeight = baseWeightKg > 0;
  const orderTotalPreview = Number(form.pricing?.regularPrice) || 0;
  const estimate = (kg) =>
    previewZone ? computeShippingForZone(previewZone, Math.round(kg * 1000), orderTotalPreview).shippingCost : null;

  // Per-option rows: new-style variants first, then old-style variation options.
  const rows = [];
  if (Array.isArray(form.variants) && form.variants.length) {
    form.variants.forEach((v, i) => {
      rows.push({
        key: `v-${i}`,
        label: (v.combination || []).join(" / ") || `Variant ${i + 1}`,
        extraKg: toKg(v.additionalShippingWeight, v.weightUnit || "g"),
      });
    });
  } else {
    (form.variations || []).forEach((v, vi) => {
      (Array.isArray(v?.options) ? v.options : []).forEach((opt, oi) => {
        const o = typeof opt === "string" ? { value: opt } : opt || {};
        rows.push({
          key: `o-${vi}-${oi}`,
          label: `${v.name || `Option ${vi + 1}`}: ${o.value || "—"}`,
          extraKg: toKg(o.additionalShippingWeight, o.shippingWeightUnit || o.weightUnit || "g"),
        });
      });
    });
  }
  const withExtra = rows.filter((r) => r.extraKg > 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div>
          <label htmlFor="p-weight" className={editorLabelClass}>
            Weight (packed)
          </label>
          <div className="flex gap-2">
            <input
              id="p-weight"
              type="number"
              min={0}
              step="any"
              value={form.inventory.weight}
              onChange={(e) => updateFormData("inventory", { ...form.inventory, weight: e.target.value })}
              className={`${editorFieldClass} min-w-0 flex-1 tabular-nums ${hasWeight ? "" : "border-amber-400"}`}
              placeholder="0"
            />
            <div className="w-20 shrink-0">
              <select
                aria-label="Weight unit"
                value={form.inventory.weightUnit || "g"}
                onChange={(e) => updateFormData("inventory", { ...form.inventory, weightUnit: e.target.value })}
                className={`${editorFieldClass} px-2`}
              >
                {WEIGHT_UNIT_OPTIONS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className={hasWeight ? editorHelpClass : "mt-1 text-xs font-medium text-amber-700"}>
            {hasWeight ? "Used to work out the delivery charge." : "Add a weight so the delivery charge is right."}
          </p>
        </div>
        <div className="xl:col-span-2">
          <span className={editorLabelClass}>Delivery charge estimate</span>
          <div className="flex min-h-9 items-center rounded-lg border border-dashed border-[#d4d4d8] bg-[#fafafa] px-3 py-1.5 text-sm text-[#303030]">
            {!previewZone
              ? "Add an active shipping zone to see an estimate."
              : !hasWeight
                ? "Enter a weight to see the estimate."
                : `About ${formatAdminPrice(estimate(baseWeightKg) ?? 0)} for ${baseWeightKg.toFixed(2)} kg (${previewZone.name})`}
          </div>
          {previewZone && hasWeight && withExtra.length ? (
            <details className="mt-2 text-xs text-[#616161]">
              <summary className="cursor-pointer font-medium text-[#1d6fb8]">
                {withExtra.length} {withExtra.length === 1 ? "option adds" : "options add"} extra weight
              </summary>
              <ul className="mt-2 max-h-56 divide-y divide-[#f1f1f1] overflow-y-auto rounded-lg border border-[#ebebeb] bg-white">
                {withExtra.map((r) => (
                  <li key={r.key} className="flex items-center justify-between gap-3 px-3 py-1.5">
                    <span className="min-w-0 truncate text-[#303030]">{r.label}</span>
                    <span className="shrink-0 tabular-nums">
                      {(baseWeightKg + r.extraKg).toFixed(2)} kg · {formatAdminPrice(estimate(baseWeightKg + r.extraKg) ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      </div>

      <div className="border-t border-[#ebebeb] pt-1">
        <SwitchRow
          label={`Bulky item (${formatPkrAmount(bulkyFeePkr())} minimum delivery charge)`}
          help={`For splitters, side skirts, spoilers, floor mats, body kits and similar. A cart with a bulky item pays at least ${formatPkrAmount(
            bulkyFeePkr()
          )} delivery; other carts at least ${formatPkrAmount(standardFeePkr())}.`}
          checked={Boolean(form.isBulky)}
          onChange={(v) => setForm((f) => ({ ...f, isBulky: v }))}
        />
      </div>
    </div>
  );
}
