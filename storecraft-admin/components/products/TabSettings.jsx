/**
 * Product editor — QR code card (collapsed until opened).
 */
"use client";

import { QRCodeGenerator } from "./QRCodeGenerator";

export function TabSettings({ form, setForm, storeUrl, displaySlug }) {
  return (
    <details className="adm-card group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="adm-card-title">QR code</span>
        <span className="text-xs text-[#616161] group-open:hidden">Show</span>
        <span className="hidden text-xs text-[#616161] group-open:inline">Hide</span>
      </summary>
      <div className="border-t border-[#ebebeb] p-4">
        <QRCodeGenerator
          productName={form.name}
          productSlug={displaySlug}
          storeUrl={storeUrl}
          ean={form.ean || ""}
          onEanChange={(v) => setForm((f) => ({ ...f, ean: v }))}
        />
      </div>
    </details>
  );
}
