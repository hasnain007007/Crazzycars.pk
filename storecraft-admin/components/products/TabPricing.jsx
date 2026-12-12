/**
 * Product editor — Inventory: article no, SKU, EAN barcode, quantity and stock rules.
 */
"use client";

import { editorFieldClass, editorHelpClass, editorLabelClass, SwitchRow } from "./EditorCard";

function randomSku() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i += 1) s += chars[Math.floor(Math.random() * chars.length)];
  return `SKU-${s}`;
}

export function InventoryFields({ form, setForm, updateFormData }) {
  const inv = form.inventory;
  const setInv = (patch) => updateFormData("inventory", { ...inv, ...patch });
  const articleMissing = !String(form.articleNo || "").trim();
  const eanLen = String(form.ean || "").length;
  const qty = Number(inv.quantity) || 0;
  const low = Number(inv.lowStockThreshold) || 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div>
          <label htmlFor="articleNo" className={editorLabelClass}>
            Article No <span className="text-red-600">*</span>
          </label>
          <input
            id="articleNo"
            type="text"
            value={form.articleNo || ""}
            onChange={(e) => setForm((f) => ({ ...f, articleNo: e.target.value }))}
            placeholder="e.g. CC-0280"
            aria-invalid={articleMissing || undefined}
            className={`${editorFieldClass} ${articleMissing ? "border-red-500" : ""}`}
          />
          <p className={articleMissing ? "mt-1 text-xs font-medium text-red-600" : editorHelpClass}>
            {articleMissing ? "Needed before the product can be saved." : "Your own code for this item."}
          </p>
        </div>
        <div>
          <label htmlFor="p-sku" className={editorLabelClass}>
            SKU
          </label>
          <div className="flex gap-2">
            <input
              id="p-sku"
              value={inv.sku}
              onChange={(e) => setInv({ sku: e.target.value })}
              className={`${editorFieldClass} min-w-0 flex-1`}
            />
            <button type="button" onClick={() => setInv({ sku: randomSku() })} className="adm-btn h-9 shrink-0">
              Generate
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="p-ean" className={editorLabelClass}>
            Barcode (EAN-13)
          </label>
          <input
            id="p-ean"
            type="text"
            inputMode="numeric"
            value={form.ean || ""}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, "");
              if (val.length <= 13) setForm((f) => ({ ...f, ean: val }));
            }}
            placeholder="13 digits"
            maxLength={13}
            className={`${editorFieldClass} font-mono tabular-nums`}
          />
          <p
            className={
              eanLen === 13
                ? "mt-1 text-xs font-medium text-emerald-700"
                : eanLen
                  ? "mt-1 text-xs font-medium text-amber-700"
                  : editorHelpClass
            }
          >
            {eanLen === 13 ? "Valid length" : eanLen ? `${eanLen} of 13 digits` : "Optional. Used when scanning."}
          </p>
        </div>
      </div>

      <div className="border-t border-[#ebebeb] pt-1">
        <SwitchRow
          label="Track quantity"
          help="Count stock down as orders come in."
          checked={inv.trackInventory !== false}
          onChange={(v) => setInv({ trackInventory: v })}
        />
        {inv.trackInventory !== false ? (
          <div className="grid grid-cols-1 gap-4 pb-2 sm:grid-cols-2 xl:max-w-2xl">
            <div>
              <label htmlFor="p-qty" className={editorLabelClass}>
                Quantity in stock
              </label>
              <input
                id="p-qty"
                type="number"
                min={0}
                value={inv.quantity}
                onChange={(e) => setInv({ quantity: e.target.value })}
                className={`${editorFieldClass} tabular-nums`}
              />
              {qty <= 0 ? (
                <p className="mt-1 text-xs font-medium text-red-600">Out of stock</p>
              ) : qty <= low ? (
                <p className="mt-1 text-xs font-medium text-amber-700">Low on stock</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="p-low" className={editorLabelClass}>
                Low stock alert at
              </label>
              <input
                id="p-low"
                type="number"
                min={0}
                value={inv.lowStockThreshold}
                onChange={(e) => setInv({ lowStockThreshold: e.target.value })}
                className={`${editorFieldClass} tabular-nums`}
              />
            </div>
          </div>
        ) : null}
        <SwitchRow
          label="Keep selling when out of stock"
          help="Customers can still order at 0 stock."
          checked={inv.allowBackorder === true}
          onChange={(v) => setInv({ allowBackorder: v })}
        />
      </div>
    </div>
  );
}
