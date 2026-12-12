"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useAdminSearchSeed } from "@/lib/useAdminSearchSeed";
import { formatAdminPrice } from "@/lib/currency";
import { AdminPage, PageHeader, StatRow, SearchInput, Segmented, Pager } from "@/components/ui/AdminPage";

function formatMoney(n) {
  return formatAdminPrice(n);
}

function formatDate(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString(undefined, { dateStyle: "medium" });
  } catch {
    return "—";
  }
}

export function CustomersPage() {
  const [search, setSearch] = useState("");
  useAdminSearchSeed(setSearch);
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({ total: 0, active: 0, blocked: 0, newThisMonth: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debounced, status]);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("limit", "20");
    if (debounced) p.set("search", debounced);
    if (status !== "all") p.set("status", status);
    return p.toString();
  }, [page, debounced, status]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers?${qs}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to load");
        return;
      }
      setRows(json.customers || []);
      setTotal(json.total ?? 0);
      setTotalPages(json.totalPages ?? 1);
      if (json.stats) setStats(json.stats);
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  }, [qs]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleToggleBlock(customer) {
    const isCurrentlyBlocked =
      customer.status === "blocked" || customer.status === "inactive" || customer.isActive === false;

    const newStatus = isCurrentlyBlocked ? "active" : "blocked";
    const newIsActive = isCurrentlyBlocked ? true : false;

    const ok = window.confirm(
      newStatus === "blocked"
        ? `Block ${customer.name}? They won't be able to place orders.`
        : `Unblock ${customer.name}?`
    );
    if (!ok) return;

    try {
      const res = await fetch(`/api/customers/${customer.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: newStatus,
          isActive: newIsActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Action failed");
        return;
      }
      toast.success(isCurrentlyBlocked ? "Customer unblocked" : "Customer blocked");
      load();
    } catch {
      toast.error("Something went wrong");
    }
  }

  async function deleteCustomer(c) {
    const ok = window.confirm(`Delete ${c.name}? This cannot be undone. Their orders will remain.`);
    if (!ok) return;
    try {
      const res = await fetch(`/api/customers/${c.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Delete failed");
        return;
      }
      setRows((prev) => prev.filter((r) => r.id !== c.id));
      setTotal((t) => Math.max(0, t - 1));
      const blocked =
        c.status === "blocked" || c.status === "inactive" || c.isActive === false;
      setStats((s) => ({
        ...s,
        total: Math.max(0, (s.total || 0) - 1),
        active: !blocked ? Math.max(0, (s.active || 0) - 1) : s.active,
        blocked: blocked ? Math.max(0, (s.blocked || 0) - 1) : s.blocked,
      }));
      toast.success("Customer deleted");
    } catch {
      toast.error("Network error");
    }
  }

  const statusOptions = [
    { value: "all", label: "All", count: stats.total },
    { value: "active", label: "Active", count: stats.active },
    { value: "blocked", label: "Blocked", count: stats.blocked },
  ];

  return (
    <AdminPage>
      <PageHeader
        title="Customers"
        subtitle="People with an account on the website. Guest buyers show up under Orders."
      />

      <StatRow
        items={[
          { label: "All customers", value: stats.total },
          { label: "Active", value: stats.active },
          { label: "Blocked", value: stats.blocked, tone: stats.blocked ? "crit" : undefined },
          { label: "Joined this month", value: stats.newThisMonth },
        ]}
      />

      <div className="adm-card">
        <div className="adm-toolbar">
          <Segmented value={status} onChange={setStatus} options={statusOptions} label="Customer status" />
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or phone" />
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 860 }}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th className="adm-num">Orders</th>
                <th className="adm-num">Spent</th>
                <th>Status</th>
                <th>Joined</th>
                <th className="adm-num">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="adm-empty">
                    Loading customers…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="adm-empty">
                    <strong>{debounced || status !== "all" ? "No customers match" : "No customers yet"}</strong>
                    {debounced || status !== "all"
                      ? "Try a different name or phone, or clear the filter."
                      : "When someone makes an account on the website, they will show here."}
                  </td>
                </tr>
              ) : (
                rows.map((c) => {
                  const isBlocked =
                    c.status === "blocked" || c.status === "inactive" || c.isActive === false;
                  return (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/customers/${c.id}`} className="adm-link">
                          {c.name || "No name"}
                        </Link>
                        <div className="adm-muted" style={{ fontSize: 12 }}>
                          {c.email || "—"}
                        </div>
                      </td>
                      <td className="adm-muted" style={{ whiteSpace: "nowrap" }}>
                        {c.phone || "—"}
                      </td>
                      <td className="adm-num">{c.orderCount ?? 0}</td>
                      <td className="adm-num">{formatMoney(c.totalSpent)}</td>
                      <td>
                        <span className={`adm-badge ${isBlocked ? "adm-badge-crit" : "adm-badge-ok"}`}>
                          {isBlocked ? "Blocked" : "Active"}
                        </span>
                      </td>
                      <td className="adm-muted" style={{ whiteSpace: "nowrap" }}>
                        {formatDate(c.joinedAt)}
                      </td>
                      <td className="adm-num">
                        <div className="adm-actions" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                          <button type="button" className="adm-btn adm-btn-sm" onClick={() => handleToggleBlock(c)}>
                            {isBlocked ? "Unblock" : "Block"}
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-sm adm-btn-critical"
                            onClick={() => deleteCustomer(c)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pager
          page={page}
          totalPages={totalPages}
          onPage={setPage}
          summary={`${total} ${total === 1 ? "customer" : "customers"}${totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}`}
        />
      </div>
    </AdminPage>
  );
}