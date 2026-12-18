"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CsvImportExportBar } from "@/components/ui/CsvImportExportBar";
import { ChevronDown, ChevronRight } from "lucide-react";
import { AdminPage, PageHeader, StatRow, SearchInput, Segmented, MoreMenu } from "@/components/ui/AdminPage";
import { thumbProps } from "@/lib/mediaThumb";

export default function CategoriesPage() {
  const [loading, setLoading] = useState(true);
  const [flatRows, setFlatRows] = useState([]);
  const [treeRows, setTreeRows] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState("tree");
  const [expanded, setExpanded] = useState({});
  const [busyFeatured, setBusyFeatured] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [flatRes, treeRes] = await Promise.all([
        fetch("/api/categories?flat=true", { credentials: "include" }),
        fetch("/api/categories?tree=true", { credentials: "include" }),
      ]);
      const [flatJson, treeJson] = await Promise.all([flatRes.json(), treeRes.json()]);
      if (!flatRes.ok || !flatJson.success) throw new Error(flatJson.error || "Failed to load categories");
      if (!treeRes.ok || !treeJson.success) throw new Error(treeJson.error || "Failed to load tree");

      setFlatRows(flatJson.categories || []);
      setTreeRows(treeJson.categories || []);

      const nextExpanded = {};
      (treeJson.categories || []).forEach((node) => {
        nextExpanded[String(node._id)] = true;
      });
      setExpanded(nextExpanded);
    } catch (error) {
      toast.error(error.message || "Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredFlat = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flatRows.filter((row) => {
      const statusOk = statusFilter === "all" ? true : row.status === statusFilter;
      const nameOk = q ? String(row.name || "").toLowerCase().includes(q) : true;
      return statusOk && nameOk;
    });
  }, [flatRows, search, statusFilter]);

  const filteredTree = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filterNode = (node) => {
      const children = (node.children || []).map(filterNode).filter(Boolean);
      const nameOk = q ? String(node.name || "").toLowerCase().includes(q) : true;
      const statusOk = statusFilter === "all" ? true : node.status === statusFilter;
      if ((nameOk && statusOk) || children.length) return { ...node, children };
      return null;
    };
    return treeRows.map(filterNode).filter(Boolean);
  }, [treeRows, search, statusFilter]);

  const stats = useMemo(() => {
    const total = flatRows.length;
    const top = flatRows.filter((c) => Number(c.level || 0) === 0).length;
    return { total, top, sub: total - top };
  }, [flatRows]);

  const isFeatured = (row) => Boolean(row?.featured ?? row?.isFeatured);

  const toggleFeatured = async (row) => {
    const id = String(row._id);
    const next = !isFeatured(row);
    setBusyFeatured(id);
    try {
      const res = await fetch(`/api/categories/${row._id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ featured: next, isFeatured: next }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Featured update failed");
      const patch = (cat) =>
        String(cat._id) === id ? { ...cat, featured: next, isFeatured: next } : cat;
      const patchTree = (nodes) =>
        (nodes || []).map((n) => ({
          ...patch(n),
          children: n.children?.length ? patchTree(n.children) : n.children,
        }));
      setFlatRows((rows) => rows.map(patch));
      setTreeRows((rows) => patchTree(rows));
    } catch (error) {
      toast.error(error.message || "Featured update failed");
    } finally {
      setBusyFeatured(null);
    }
  };

  const featuredToggle = (row) => {
    const featured = isFeatured(row);
    const id = String(row._id);
    const busy = busyFeatured === id;
    return (
      <button
        type="button"
        className="adm-switch"
        disabled={busy}
        onClick={() => toggleFeatured(row)}
        aria-pressed={featured}
        aria-label={featured ? `Stop featuring ${row.name}` : `Feature ${row.name}`}
        title={featured ? "Featured on the website — click to remove" : "Feature on the website"}
      >
        <span aria-hidden />
      </button>
    );
  };

  const tryDelete = async (row) => {
    const ok = window.confirm(
      "This will remove the category. Products in this category will be uncategorized."
    );
    if (!ok) return;
    try {
      const res = await fetch(`/api/categories/${row._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Delete failed");
      toast.success("Category deleted");
      load();
    } catch (error) {
      toast.error(error.message || "Delete failed");
    }
  };

  const subLabel = (row) => {
    const n = (row.children || []).length;
    const parts = [`${row.productCount || 0} ${row.productCount === 1 ? "product" : "products"}`];
    if (n) parts.push(`${n} ${n === 1 ? "sub-category" : "sub-categories"}`);
    if (!row.productCount && String(row.status || "active") === "active") parts.push("hidden from Google");
    return parts.join(" · ");
  };

  const rowActions = (row) => (
    <div className="adm-actions" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
      <Link href={`/catalog/categories/${row._id}/edit`} className="adm-btn adm-btn-sm">
        Edit
      </Link>
      <MoreMenu>
        <Link role="menuitem" href={`/catalog/categories/new?parent=${row._id}`}>
          Add a sub-category
        </Link>
        <button type="button" role="menuitem" className="adm-menu-crit" onClick={() => tryDelete(row)}>
          Delete
        </button>
      </MoreMenu>
    </div>
  );

  const renderTree = (nodes, level = 0) =>
    nodes.flatMap((node) => {
      const hasChildren = (node.children || []).length > 0;
      const open = expanded[String(node._id)] ?? true;
      const active = node.status === "active";
      const out = [
        <tr key={node._id}>
          <td>
            <div style={{ display: "flex", alignItems: "center", gap: 6, paddingLeft: level * 22, minWidth: 0 }}>
              {hasChildren ? (
                <button
                  type="button"
                  className="adm-btn adm-btn-plain adm-btn-sm"
                  style={{ color: "var(--a-sub)", width: 24, padding: 0 }}
                  aria-expanded={open}
                  aria-label={open ? `Hide ${node.name} sub-categories` : `Show ${node.name} sub-categories`}
                  onClick={() => setExpanded((s) => ({ ...s, [String(node._id)]: !open }))}
                >
                  {open ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                </button>
              ) : (
                <span style={{ width: 24, flex: "none" }} />
              )}
              <div style={{ minWidth: 0 }}>
                <Link href={`/catalog/categories/${node._id}/edit`} className="adm-link" style={{ color: "var(--a-text)" }}>
                  {node.name}
                </Link>
                <div className="adm-muted" style={{ fontSize: 12 }}>
                  {subLabel(node)}
                </div>
              </div>
            </div>
          </td>
          <td>
            <span className={`adm-badge ${active ? "adm-badge-ok" : ""}`}>{active ? "Active" : "Draft"}</span>
          </td>
          <td>{featuredToggle(node)}</td>
          <td className="adm-num">{rowActions(node)}</td>
        </tr>,
      ];
      if (hasChildren && open) out.push(...renderTree(node.children, level + 1));
      return out;
    });

  const statusOptions = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "draft", label: "Draft" },
  ];

  return (
    <AdminPage>
      <PageHeader
        title="Categories"
        subtitle="How products are grouped on the website. Sub-categories sit under a main one."
        actions={
          <>
            <CsvImportExportBar endpoint="/api/categories/csv" label="Categories" onImported={load} />
            <Link href="/catalog/categories/new" className="adm-btn adm-btn-primary">
              Add category
            </Link>
          </>
        }
      />

      <StatRow
        items={[
          { label: "All categories", value: stats.total },
          { label: "Main categories", value: stats.top },
          { label: "Sub-categories", value: stats.sub },
        ]}
      />

      <div className="adm-card">
        <div className="adm-toolbar">
          <Segmented value={statusFilter} onChange={setStatusFilter} options={statusOptions} label="Category status" />
          <SearchInput value={search} onChange={setSearch} placeholder="Search categories" />
          <Segmented
            value={view}
            onChange={setView}
            label="Layout"
            options={[
              { value: "tree", label: "Grouped" },
              { value: "flat", label: "List" },
            ]}
          />
        </div>
        <div className="adm-table-wrap">
          {loading ? (
            <div className="adm-empty">Loading categories…</div>
          ) : view === "tree" ? (
            filteredTree.length ? (
              <table className="adm-table" style={{ minWidth: 620 }}>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Featured</th>
                    <th className="adm-num">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>{renderTree(filteredTree)}</tbody>
              </table>
            ) : (
              <EmptyCats />
            )
          ) : filteredFlat.length ? (
            <table className="adm-table" style={{ minWidth: 760 }}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Sits under</th>
                  <th className="adm-num">Products</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th className="adm-num">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredFlat.map((row) => {
                  const active = row.status === "active";
                  return (
                    <tr key={row._id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {row.image?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              {...thumbProps(row.image.url)}
                              alt={row.image?.altText || row.name}
                              style={{ width: 36, height: 36, borderRadius: 8, objectFit: "cover", flex: "none" }}
                            />
                          ) : (
                            <div
                              aria-hidden
                              style={{
                                width: 36,
                                height: 36,
                                borderRadius: 8,
                                background: "var(--a-subdued)",
                                border: "1px solid var(--a-border)",
                                flex: "none",
                              }}
                            />
                          )}
                          <Link
                            href={`/catalog/categories/${row._id}/edit`}
                            className="adm-link"
                            style={{ color: "var(--a-text)" }}
                          >
                            {row.name}
                          </Link>
                        </div>
                      </td>
                      <td className="adm-muted">{row.parentName || "Main category"}</td>
                      <td className="adm-num">
                        {row.productCount || 0}
                        {active && !row.productCount ? (
                          <div
                            className="adm-muted"
                            style={{ fontSize: 12, whiteSpace: "nowrap" }}
                            title="No products yet, so the website sends this page to its parent category and Google does not list it."
                          >
                            Hidden from Google
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <span className={`adm-badge ${active ? "adm-badge-ok" : ""}`}>{active ? "Active" : "Draft"}</span>
                      </td>
                      <td>{featuredToggle(row)}</td>
                      <td className="adm-num">{rowActions(row)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <EmptyCats />
          )}
        </div>
      </div>
    </AdminPage>
  );
}

function EmptyCats() {
  return (
    <div className="adm-empty">
      <strong>No categories match</strong>
      Try a different name or clear the filter.
    </div>
  );
}
