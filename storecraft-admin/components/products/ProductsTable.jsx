/**
 * Products admin table: selection, stock badges, featured toggle, actions.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { computeProductSaleState } from "@/lib/productSale";
import { getFitmentBadge } from "@/lib/vehicleCompatibility";
import { formatAdminPrice } from "@/lib/currency";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";
import { ProductQrCompact } from "./QRCodeGenerator";
import { thumbProps } from "@/lib/mediaThumb";
import { MoreMenu } from "@/components/ui/AdminPage";

function thumbUrl(p) {
  const imgs = p.media?.images || [];
  const main = imgs.find((i) => i.isMain) || imgs[0];
  return main?.url || null;
}

function StockCell({ row }) {
  const track = row.inventory?.trackInventory !== false;
  const q = Number(row.inventory?.quantity) ?? 0;
  const th = Number(row.inventory?.lowStockThreshold ?? 5);
  if (!track) {
    return <span className="text-[#9ca3af]">—</span>;
  }
  if (q === 0) {
    return <span className="adm-badge adm-badge-crit">Out of stock</span>;
  }
  if (q > 0 && q <= th) {
    return (
      <div className="flex flex-col gap-0.5">
        <span className="adm-badge adm-badge-warn w-fit">Low stock</span>
        <span className="text-sm font-medium text-amber-700">{q}</span>
      </div>
    );
  }
  return <span className="text-sm font-semibold text-emerald-700">{q}</span>;
}

const storeBase = getStorefrontBaseUrl();

export function ProductsTable({
  rows,
  loading,
  selectedIds,
  onSelectChange,
  onDeleteRow,
  onRefresh,
  onRowPatch,
}) {
  const [busyFeatured, setBusyFeatured] = useState(null);
  const [busyDeal, setBusyDeal] = useState(null);
  const [qrRow, setQrRow] = useState(null);

  const allIds = useMemo(() => rows.map((r) => String(r._id)), [rows]);
  const allSelected = rows.length > 0 && allIds.every((id) => selectedIds.has(id));

  const toggleAll = useCallback(() => {
    if (allSelected) {
      onSelectChange(new Set());
    } else {
      onSelectChange(new Set(allIds));
    }
  }, [allSelected, allIds, onSelectChange]);

  const toggleOne = useCallback(
    (id) => {
      const next = new Set(selectedIds);
      const sid = String(id);
      if (next.has(sid)) next.delete(sid);
      else next.add(sid);
      onSelectChange(next);
    },
    [selectedIds, onSelectChange]
  );

  const setFeatured = async (row, value) => {
    const id = String(row._id);
    const prev = Boolean(row.featured || row.isFeatured);
    setBusyFeatured(id);
    onRowPatch?.(id, { featured: value, isFeatured: value });
    try {
      const res = await fetch(`/api/products/${row._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ featured: value }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Update failed");
      toast.success(value ? "Added to Featured (Best Sellers)" : "Removed from Featured");
      onRefresh?.({ silent: true });
    } catch (e) {
      onRowPatch?.(id, { featured: prev, isFeatured: prev });
      toast.error(e.message || "Update failed");
    } finally {
      setBusyFeatured(null);
    }
  };

  const setHotDeal = async (row, value) => {
    const id = String(row._id);
    const prev = Boolean(row.isDeal);
    setBusyDeal(id);
    onRowPatch?.(id, { isDeal: value });
    try {
      const res = await fetch(`/api/products/${row._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isDeal: value }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Update failed");
      toast.success(value ? "Added to Hot Deals" : "Removed from Hot Deals");
      onRefresh?.({ silent: true });
    } catch (e) {
      onRowPatch?.(id, { isDeal: prev });
      toast.error(e.message || "Update failed");
    } finally {
      setBusyDeal(null);
    }
  };

  if (loading) {
    return (
      <div className="adm-empty">Loading products…</div>
    );
  }

  return (
    <div>
      <div className="adm-table-wrap">
        <table className="adm-table" style={{ minWidth: 1040 }}>
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-4 w-4 rounded border-[#d1d5db] text-[#1d6fb8]"
                  aria-label="Select all on page"
                />
              </th>
              <th style={{ minWidth: 260 }}>Product</th>
              <th>Fits</th>
              <th>Category</th>
              <th className="adm-num">Price</th>
              <th className="adm-num">Sold</th>
              <th>Stock</th>
              <th>Status</th>
              <th title="Shows in Best Sellers on the homepage">Best seller</th>
              <th title="Shows in Hot Deals on the homepage">Hot deal</th>
              <th className="adm-num">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const id = String(row._id);
              const cats = row.categories || [];
              const catLabel = cats
                .map((c) => (typeof c === "object" && c?.name ? c.name : ""))
                .filter(Boolean)
                .join(", ");
              const reg = row.pricing?.regularPrice;
              const saleState = computeProductSaleState(row.pricing);
              const eff = saleState.effectiveSalePrice;
              const priceLabel =
                saleState.isOnSale && eff != null && Number(eff) < Number(reg) ? (
                  <span>
                    <span className="text-emerald-700">{formatAdminPrice(eff)}</span>
                    <span className="ml-1 text-xs text-[#9ca3af] line-through">{formatAdminPrice(reg || 0)}</span>
                  </span>
                ) : (
                  <span>{formatAdminPrice(reg || 0)}</span>
                );
              const img = thumbUrl(row);
              const fitBadge = getFitmentBadge(row);

              return (
                <tr key={id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(id)}
                      onChange={() => toggleOne(id)}
                      className="h-4 w-4 rounded border-[#d1d5db] text-[#1d6fb8]"
                      aria-label={`Select ${row.name}`}
                    />
                  </td>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[var(--a-border)] bg-[var(--a-subdued)]">
                        {img ? (
                          <Image {...thumbProps(img)} alt="" fill className="object-cover" unoptimized sizes="40px" />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <Link href={`/catalog/products/${id}`} className="adm-link line-clamp-2" style={{ color: "var(--a-text)" }}>
                          {row.name}
                        </Link>
                        {row.articleNo ? <p className="adm-muted text-xs">{row.articleNo}</p> : null}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${fitBadge.className}`}
                      title={fitBadge.label}
                    >
                      <span aria-hidden>{fitBadge.icon}</span>
                      {fitBadge.label}
                    </span>
                  </td>
                  <td className="adm-muted max-w-[180px] truncate">{catLabel || "—"}</td>
                  <td className="adm-num">{priceLabel}</td>
                  <td className="adm-num">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="font-semibold tabular-nums">
                        {Number(row.sales?.qtySold || 0).toLocaleString("en-PK")}
                      </span>
                      {row.sales?.showRevenue ? (
                        <span className="text-[11px] tabular-nums text-emerald-700">
                          {formatAdminPrice(row.sales?.revenue || 0)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-gray-400">
                          {Number(row.sales?.orderCount || 0)} order
                          {Number(row.sales?.orderCount || 0) === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <StockCell row={row} />
                  </td>
                  <td>
                    <span
                      className={`adm-badge ${
                        row.status === "active" ? "adm-badge-ok" : row.status === "draft" ? "" : "adm-badge-warn"
                      }`}
                    >
                      {row.status === "active" ? "Active" : row.status === "draft" ? "Draft" : "Hidden"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={busyFeatured === id}
                      onClick={() => setFeatured(row, !(row.featured || row.isFeatured))}
                      className="adm-switch"
                      aria-pressed={Boolean(row.featured || row.isFeatured)}
                      aria-label="Toggle featured (Best Sellers)"
                      title="Best Sellers on homepage"
                    >
                      <span aria-hidden />
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={busyDeal === id}
                      onClick={() => setHotDeal(row, !row.isDeal)}
                      className="adm-switch"
                      aria-pressed={Boolean(row.isDeal)}
                      aria-label="Toggle hot deal"
                      title="Hot Deals on homepage"
                    >
                      <span aria-hidden />
                    </button>
                  </td>
                  <td>
                    <div className="adm-actions" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                      <Link href={`/catalog/products/${id}`} className="adm-btn adm-btn-sm">
                        Edit
                      </Link>
                      <MoreMenu>
                        <Link role="menuitem" href={`/orders?productId=${encodeURIComponent(id)}`}>
                          Orders with this product
                        </Link>
                        {row.status === "active" ? (
                          <button type="button" role="menuitem" onClick={() => setQrRow(row)}>
                            Show QR code
                          </button>
                        ) : null}
                        <button type="button" role="menuitem" className="adm-menu-crit" onClick={() => onDeleteRow(row)}>
                          Delete
                        </button>
                      </MoreMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {qrRow ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close" onClick={() => setQrRow(null)} />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#111827]">Product QR</h3>
              <button type="button" className="text-[#6b7280] hover:text-[#111827]" onClick={() => setQrRow(null)} aria-label="Close">
                ✕
              </button>
            </div>
            <ProductQrCompact productName={qrRow.name} productSlug={qrRow.slug} storeUrl={storeBase} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
