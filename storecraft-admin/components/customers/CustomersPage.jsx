"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useAdminSearchSeed } from "@/lib/useAdminSearchSeed";
import { formatAdminPrice } from "@/lib/currency";
import { AdminPage, PageHeader, StatRow, SearchInput, Segmented, Pager, MoreMenu } from "@/components/ui/AdminPage";
import { openWhatsApp } from "@/components/orders/OrderWhatsAppButton";
import { downloadCsv } from "@/lib/downloadCsv";
import { Download } from "lucide-react";
import { isGuestCheckoutEmail } from "@/lib/guestCustomerDisplay";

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

function timeAgo(d) {
  if (!d) return "";
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  if (!Number.isFinite(days) || days < 0) return "";
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.round(days / 365);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}

const VIEWS = [
  { value: "buyers", label: "Everyone who bought" },
  { value: "accounts", label: "Website accounts" },
];

export function CustomersPage() {
  const [view, setView] = useState("buyers");
  const [search, setSearch] = useState("");
  useAdminSearchSeed(setSearch);

  useEffect(() => {
    const t = setTimeout(() => {
      if (new URLSearchParams(window.location.search).get("view") === "accounts") setView("accounts");
    }, 0);
    return () => clearTimeout(t);
  }, []);

  function changeView(v) {
    setView(v);
    const url = new URL(window.location.href);
    if (v === "accounts") url.searchParams.set("view", "accounts");
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  }

  return (
    <AdminPage wide>
      <PageHeader
        title="Customers"
        subtitle={
          view === "buyers"
            ? "Everyone who has bought from you, from the website or a shop invoice. Matched by phone number."
            : "People with a login on the website."
        }
        actions={
          <Segmented value={view} onChange={changeView} options={VIEWS} label="Which customers" />
        }
      />
      {view === "buyers" ? (
        <BuyersView search={search} setSearch={setSearch} />
      ) : (
        <AccountsView search={search} setSearch={setSearch} />
      )}
    </AdminPage>
  );
}

const SEGMENTS = [
  { value: "all", label: "All" },
  { value: "returning", label: "Bought 2+ times" },
  { value: "one", label: "Bought once" },
  { value: "new", label: "New in 30 days" },
  { value: "lapsed", label: "Not back in 90 days" },
];

function BuyersView({ search, setSearch }) {
  const [debounced, setDebounced] = useState("");
  const [segment, setSegment] = useState("all");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debounced, segment, sort]);

  const qs = useMemo(() => {
    const p = new URLSearchParams({ page: String(page), limit: "25", segment, sort });
    if (debounced) p.set("search", debounced);
    return p.toString();
  }, [page, debounced, segment, sort]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/customers/buyers?${qs}`, { credentials: "include" });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.success) {
          toast.error(json.error || "Failed to load");
          return;
        }
        setRows(json.buyers || []);
        setTotal(json.total ?? 0);
        setTotalPages(json.totalPages ?? 1);
        setStats(json.stats || null);
      } catch {
        if (!cancelled) toast.error("Network error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [qs]);

  function exportCsv() {
    const p = new URLSearchParams({ segment, sort, format: "csv" });
    if (debounced) p.set("search", debounced);
    void downloadCsv(`/api/customers/buyers?${p}`, "customers.csv");
  }

  function whatsApp(b) {
    const first = String(b.name || "").trim().split(/\s+/)[0];
    openWhatsApp(b.phone, `Assalam o Alaikum${first ? ` ${first}` : ""}, `);
  }

  const counts = stats?.counts || {};

  return (
    <>
      <StatRow
        items={[
          { label: "Customers", value: stats ? stats.total : "—" },
          {
            label: "Bought more than once",
            value: stats ? stats.returning : "—",
            note: stats ? `${stats.returningRate}% come back` : undefined,
          },
          { label: "Average spend per customer", value: stats ? formatMoney(stats.avgSpent) : "—" },
          { label: "New in the last 30 days", value: stats ? stats.newThisMonth : "—" },
        ]}
      />

      <div className="adm-card">
        <div className="adm-toolbar" style={{ borderBottom: "1px solid var(--a-border)" }}>
          <Segmented
            value={segment}
            onChange={setSegment}
            label="Customer group"
            options={SEGMENTS.map((s) => ({ ...s, count: counts[s.value] }))}
          />
        </div>
        <div className="adm-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone, city or email" />
          <select className="adm-select" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recent">Last order, newest first</option>
            <option value="spent">Spent the most</option>
            <option value="orders">Most orders</option>
            <option value="name">Name A–Z</option>
          </select>
          <button type="button" className="adm-btn" onClick={exportCsv} title="Download this list as a spreadsheet">
            <Download aria-hidden />
            Export
          </button>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 980 }}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th className="adm-num">Orders</th>
                <th className="adm-num">Spent</th>
                <th className="adm-num">Average order</th>
                <th>Last order</th>
                <th>Customer since</th>
                <th className="adm-num">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length ? (
                <tr>
                  <td colSpan={8} className="adm-empty">
                    Loading customers…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="adm-empty">
                    <strong>{debounced || segment !== "all" ? "No customers match" : "No customers yet"}</strong>
                    {debounced || segment !== "all"
                      ? "Try a different name or phone, or another group."
                      : "When someone places an order or you make an invoice, they will show here."}
                  </td>
                </tr>
              ) : (
                rows.map((b) => {
                  const ordersHref = b.phoneKey ? `/orders?q=${encodeURIComponent(b.phoneKey)}` : `/orders?q=${encodeURIComponent(b.name || "")}`;
                  return (
                    <tr key={b.key} style={loading ? { opacity: 0.6 } : undefined}>
                      <td style={{ maxWidth: 280 }}>
                        <Link href={ordersHref} className="adm-link" title="See their orders">
                          {b.name || "No name"}
                        </Link>
                        <div className="adm-muted" style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {[b.city, b.email].filter(Boolean).join(" · ") || "—"}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {b.phone ? (
                          <a href={`tel:${b.phone}`} className="adm-muted" style={{ textDecoration: "none" }}>
                            {b.phone}
                          </a>
                        ) : (
                          <span className="adm-muted">—</span>
                        )}
                      </td>
                      <td className="adm-num">
                        {b.count}
                        {b.invoices ? (
                          <div className="adm-muted" style={{ fontSize: 12 }}>
                            {b.invoices} in shop
                          </div>
                        ) : null}
                      </td>
                      <td className="adm-num" style={{ fontWeight: 600 }}>
                        {formatMoney(b.spent)}
                      </td>
                      <td className="adm-num adm-muted">{formatMoney(b.avg)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {b.lastId ? (
                          <Link href={b.lastKind === "invoice" ? `/invoices/${b.lastId}` : `/orders/${b.lastId}`} className="adm-link" style={{ fontWeight: 500 }}>
                            {b.lastNumber || "Open"}
                          </Link>
                        ) : null}
                        <div className="adm-muted" style={{ fontSize: 12 }}>
                          {timeAgo(b.lastAt)}
                        </div>
                      </td>
                      <td className="adm-muted" style={{ whiteSpace: "nowrap" }}>
                        {formatDate(b.firstAt)}
                      </td>
                      <td className="adm-num">
                        <div className="adm-actions" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                          {b.phone ? (
                            <button type="button" className="adm-btn adm-btn-sm" onClick={() => whatsApp(b)}>
                              WhatsApp
                            </button>
                          ) : null}
                          <MoreMenu>
                            <Link role="menuitem" href={ordersHref}>
                              See their orders
                            </Link>
                            {b.lastKind === "order" && b.lastId ? (
                              <Link role="menuitem" href={`/invoices/new?fromOrder=${b.lastId}`}>
                                New invoice for them
                              </Link>
                            ) : null}
                            {b.customerId ? (
                              <Link role="menuitem" href={`/customers/${b.customerId}`}>
                                Customer profile
                              </Link>
                            ) : null}
                          </MoreMenu>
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
    </>
  );
}

function AccountsView({ search, setSearch }) {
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
    <>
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
                          {c.email && !isGuestCheckoutEmail(c.email) ? c.email : "No email"}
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
    </>
  );
}