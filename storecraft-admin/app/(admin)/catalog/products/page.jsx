/**
 * Products list: stats, filters, table, bulk delete, pagination.
 */
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useAdminSearchSeed } from "@/lib/useAdminSearchSeed";
import { ProductsTable } from "@/components/products/ProductsTable";
import { ProductBulkAddOnsModal } from "@/components/products/ProductBulkAddOnsModal";
import { ProductBulkSpreadsheet } from "@/components/products/ProductBulkSpreadsheet";
import { CsvImportExportBar } from "@/components/ui/CsvImportExportBar";
import { AdminPage, PageHeader, StatRow, SearchInput, Segmented } from "@/components/ui/AdminPage";

export default function ProductsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  useAdminSearchSeed(setSearch);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ total: 0, active: 0, draft: 0, lowStock: 0 });
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkAddOnsOpen, setBulkAddOnsOpen] = useState(false);
  const [bulkSpreadsheetOpen, setBulkSpreadsheetOpen] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/categories?page=1&limit=500", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json.success) setCategories(json.data || []);
      } catch {
        if (!cancelled) setCategories([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchList = useCallback(async (opts = {}) => {
    const silent = Boolean(opts?.silent);
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "50" });
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (status) params.set("status", status);
      if (category) params.set("category", category);
      const res = await fetch(`/api/products?${params}`, { credentials: "include", cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load");
      setRows(json.data || []);
      setTotalPages(json.totalPages || 1);
      setTotal(json.total ?? 0);
      if (json.stats) setStats(json.stats);
    } catch (e) {
      if (!silent) toast.error(e.message || "Failed to load");
      if (!silent) setRows([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page, debouncedSearch, status, category]);

  const patchRow = useCallback((id, patch) => {
    const sid = String(id);
    setRows((prev) =>
      prev.map((row) => (String(row._id) === sid ? { ...row, ...patch } : row))
    );
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, category]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, debouncedSearch, status, category]);

  const hasSelection = selectedIds.size > 0;
  const pageAllSelected =
    rows.length > 0 && rows.every((r) => selectedIds.has(String(r._id)));
  const canSelectAllMatching = total > 0 && (!pageAllSelected || selectedIds.size < total);

  const selectAllMatching = async () => {
    setSelectingAll(true);
    try {
      const params = new URLSearchParams({ page: "1", limit: "200", lite: "1", stats: "0" });
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (status) params.set("status", status);
      if (category) params.set("category", category);
      const res = await fetch(`/api/products?${params}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to select all");
      const ids = (json.data || []).map((r) => String(r._id));
      if (!ids.length) {
        toast.error("No products to select");
        return;
      }
      setSelectedIds(new Set(ids));
      const capped = (json.total ?? ids.length) > ids.length;
      toast.success(
        capped
          ? `Selected first ${ids.length} of ${json.total} matching (bulk max 200)`
          : `Selected all ${ids.length} matching product(s)`
      );
    } catch (e) {
      toast.error(e.message || "Select all failed");
    } finally {
      setSelectingAll(false);
    }
  };

  const confirmDeleteOne = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/products/${deleteTarget._id}`, { method: "DELETE", credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Delete failed");
      toast.success("Product deleted");
      setDeleteTarget(null);
      fetchList();
    } catch (e) {
      toast.error(e.message || "Delete failed");
    }
  };

  const bulkDelete = async () => {
    if (!hasSelection) return;
    if (!window.confirm(`Delete ${selectedIds.size} product(s)? This cannot be undone.`)) return;
    setBulkDeleting(true);
    try {
      const ids = [...selectedIds];
      for (const id of ids) {
        const res = await fetch(`/api/products/${id}`, { method: "DELETE", credentials: "include" });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Delete failed");
      }
      toast.success("Selected products deleted");
      setSelectedIds(new Set());
      fetchList();
    } catch (e) {
      toast.error(e.message || "Bulk delete failed");
    } finally {
      setBulkDeleting(false);
    }
  };

  const filtered = Boolean(debouncedSearch || status || category);

  return (
    <AdminPage>
      <PageHeader
        title="Products"
        subtitle="Everything listed on the website: prices, stock and where each item shows."
        actions={
          <>
            <CsvImportExportBar endpoint="/api/products/csv" label="Products" onImported={fetchList} />
            <Link href="/catalog/products/new" className="adm-btn adm-btn-primary">
              Add product
            </Link>
          </>
        }
      />

      <StatRow
        items={[
          { label: "All products", value: stats.total },
          { label: "Active on website", value: stats.active },
          { label: "Drafts", value: stats.draft },
          { label: "Low on stock", value: stats.lowStock, tone: stats.lowStock ? "crit" : undefined },
        ]}
      />

      <div className="adm-card">
        <div className="adm-toolbar">
          <Segmented
            label="Product status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "", label: "All" },
              { value: "active", label: "Active" },
              { value: "draft", label: "Draft" },
              { value: "inactive", label: "Hidden" },
            ]}
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, SKU or article number" />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="adm-select"
            aria-label="Category"
            style={{ maxWidth: 220 }}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {hasSelection ? (
          <div className="adm-bulkbar">
            <span>
              <strong>{selectedIds.size} selected</strong>
              {total > selectedIds.size ? (
                <button
                  type="button"
                  className="adm-btn adm-btn-plain adm-btn-sm"
                  disabled={selectingAll || bulkDeleting}
                  onClick={selectAllMatching}
                >
                  {selectingAll ? "Selecting…" : `Select all ${Math.min(total, 200)} matching`}
                </button>
              ) : null}
            </span>
            <div className="adm-actions">
              <button
                type="button"
                className="adm-btn adm-btn-sm"
                disabled={bulkDeleting}
                onClick={() => setBulkSpreadsheetOpen(true)}
              >
                Edit together
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-sm"
                disabled={bulkDeleting}
                onClick={() => setBulkAddOnsOpen(true)}
              >
                Add-ons
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-sm adm-btn-critical"
                disabled={bulkDeleting}
                onClick={bulkDelete}
              >
                {bulkDeleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        ) : null}

        {!loading && rows.length === 0 ? (
          <div className="adm-empty" style={{ borderTop: "1px solid var(--a-border)" }}>
            <strong>{filtered ? "No products match" : "No products yet"}</strong>
            {filtered ? (
              "Try a different search or clear the filters."
            ) : (
              <Link href="/catalog/products/new" className="adm-btn adm-btn-primary" style={{ marginTop: 12 }}>
                Add your first product
              </Link>
            )}
          </div>
        ) : (
          <div style={{ borderTop: "1px solid var(--a-border)" }}>
            <ProductsTable
              rows={rows}
              loading={loading}
              selectedIds={selectedIds}
              onSelectChange={setSelectedIds}
              onDeleteRow={(row) => setDeleteTarget(row)}
              onRefresh={fetchList}
              onRowPatch={patchRow}
            />
          </div>
        )}

        <div className="adm-card-foot">
          <span>
            {total} {total === 1 ? "product" : "products"}
            {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}
            {canSelectAllMatching && !hasSelection ? (
              <>
                {" · "}
                <button
                  type="button"
                  className="adm-btn adm-btn-plain adm-btn-sm"
                  disabled={selectingAll || loading}
                  onClick={selectAllMatching}
                >
                  {selectingAll ? "Selecting…" : `Select all ${Math.min(total, 200)}`}
                </button>
              </>
            ) : null}
          </span>
          {totalPages > 1 ? (
            <div className="adm-actions">
              <button type="button" className="adm-btn adm-btn-sm" disabled={page <= 1} onClick={() => setPage(1)}>
                First
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <select
                className="adm-select"
                style={{ height: 28 }}
                aria-label="Go to page"
                value={page}
                onChange={(e) => setPage(Number(e.target.value))}
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    Page {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="adm-btn adm-btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage(totalPages)}
              >
                Last
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {bulkAddOnsOpen ? (
        <ProductBulkAddOnsModal
          selectedCount={selectedIds.size}
          selectedIds={[...selectedIds]}
          onClose={() => setBulkAddOnsOpen(false)}
          onSaved={() => {
            setSelectedIds(new Set());
            fetchList();
          }}
        />
      ) : null}

      {bulkSpreadsheetOpen ? (
        <ProductBulkSpreadsheet
          selectedIds={[...selectedIds]}
          onClose={() => setBulkSpreadsheetOpen(false)}
          onSaved={() => {
            setSelectedIds(new Set());
            fetchList();
          }}
        />
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close" onClick={() => setDeleteTarget(null)} />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-[#e5e7eb] bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[#111827]">Delete this product?</h3>
            <p className="mt-2 text-sm text-[#6b7280]">{deleteTarget.name}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="adm-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteOne}
                className="adm-btn adm-btn-critical"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminPage>
  );
}
