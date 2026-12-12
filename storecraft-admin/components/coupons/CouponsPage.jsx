"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Download } from "lucide-react";
import { formatAdminPrice } from "@/lib/currency";
import { downloadCsv } from "@/lib/downloadCsv";
import { AdminPage, PageHeader, StatRow, SearchInput, Segmented, MoreMenu } from "@/components/ui/AdminPage";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";
import { couponShareLink } from "@/lib/couponShareLink";

const TABS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "scheduled", label: "Scheduled" },
  { value: "expired", label: "Ended" },
  { value: "inactive", label: "Turned off" },
];

const STATUS_BADGE = {
  active: { label: "Active", cls: "adm-badge-ok" },
  scheduled: { label: "Scheduled", cls: "" },
  expired: { label: "Ended", cls: "adm-badge-warn" },
  inactive: { label: "Off", cls: "" },
};

function formatDate(d) {
  if (!d) return "";
  try {
    return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

/** "10% off, up to Rs 500" / "Rs 300 off" */
export function couponSummary(c) {
  const off =
    c.discountType === "percentage"
      ? `${c.discountValue}% off${Number(c.maxDiscount) > 0 ? `, up to ${formatAdminPrice(c.maxDiscount)}` : ""}`
      : `${formatAdminPrice(c.discountValue)} off`;
  return off;
}

export function couponConditions(c) {
  const parts = [];
  if (Number(c.minOrderAmount) > 0) parts.push(`Orders over ${formatAdminPrice(c.minOrderAmount)}`);
  if (c.appliesTo === "categories" && (c.categories || []).length) parts.push(`Only ${c.categories.join(", ")}`);
  if (c.oncePerCustomer) parts.push("Once per customer");
  return parts.length ? parts.join(" · ") : "Any order";
}

function endsText(c) {
  if (c.startsAt && new Date(c.startsAt).getTime() > Date.now()) {
    return { text: `Starts ${formatDate(c.startsAt)}${c.expiryDate ? `, ends ${formatDate(c.expiryDate)}` : ""}`, warn: false };
  }
  if (!c.expiryDate) return { text: "No end date", warn: false };
  const ms = new Date(c.expiryDate).getTime() - Date.now();
  if (!Number.isFinite(ms)) return { text: "—", warn: false };
  if (ms < 0) return { text: `Ended ${formatDate(c.expiryDate)}`, warn: false };
  const days = Math.ceil(ms / 86400000);
  if (days <= 7) return { text: days <= 1 ? "Ends today" : `Ends in ${days} days`, warn: true };
  return { text: `Ends ${formatDate(c.expiryDate)}`, warn: false };
}

export function CouponsPage() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ filter });
      if (debounced) params.set("search", debounced);
      const res = await fetch(`/api/coupons?${params}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to load coupons");
        return;
      }
      setRows(json.coupons || []);
      if (json.stats) setStats(json.stats);
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  }, [filter, debounced]);

  useEffect(() => {
    load();
  }, [load]);

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`${code} copied`);
    } catch {
      window.prompt("Copy this code:", code);
    }
  }

  async function copyShareLink(code) {
    const link = couponShareLink(code, getStorefrontBaseUrl());
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied. Anyone who opens it gets the code applied at checkout.");
    } catch {
      window.prompt("Copy this link:", link);
    }
  }

  async function setOn(c, on) {
    setBusyId(c.id);
    try {
      const res = await fetch(`/api/coupons/${c.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: on ? "active" : "inactive" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.error || "Could not update the coupon");
        return;
      }
      toast.success(on ? `${c.code} turned on` : `${c.code} turned off. Customers can't use it now.`);
      await load();
    } catch {
      toast.error("Network error");
    } finally {
      setBusyId("");
    }
  }

  async function remove(c) {
    if (!window.confirm(`Delete coupon ${c.code}? Past orders keep their discount.`)) return;
    setBusyId(c.id);
    try {
      const res = await fetch(`/api/coupons/${c.id}`, { method: "DELETE", credentials: "include" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.error || "Delete failed");
        return;
      }
      toast.success("Coupon deleted");
      await load();
    } catch {
      toast.error("Network error");
    } finally {
      setBusyId("");
    }
  }

  function exportCsv() {
    const params = new URLSearchParams({ filter, format: "csv" });
    if (debounced) params.set("search", debounced);
    void downloadCsv(`/api/coupons?${params}`, "coupons.csv");
  }

  const counts = { all: stats?.total, active: stats?.active, scheduled: stats?.scheduled, expired: stats?.expired, inactive: stats?.inactive };

  return (
    <AdminPage wide>
      <PageHeader
        title="Coupons"
        subtitle="Discount codes customers type at checkout. See how much each one brings in."
        actions={
          <>
            <button type="button" className="adm-btn" onClick={exportCsv} title="Download the coupons in this view as a spreadsheet">
              <Download aria-hidden />
              Export
            </button>
            <Link href="/coupons/new" className="adm-btn adm-btn-primary">
              Add coupon
            </Link>
          </>
        }
      />

      <StatRow
        items={[
          { label: "Active codes", value: stats ? stats.active : "—", note: stats ? `${stats.total} in total` : undefined },
          { label: "Orders with a code, 30 days", value: stats ? stats.orders30 : "—", note: stats ? `${stats.usedToday} today` : undefined },
          { label: "Sales from codes, 30 days", value: stats ? formatAdminPrice(stats.sales30) : "—" },
          { label: "Discount given, 30 days", value: stats ? formatAdminPrice(stats.discount30) : "—" },
        ]}
      />

      <div className="adm-card">
        <div className="adm-toolbar" style={{ borderBottom: "1px solid var(--a-border)" }}>
          <Segmented
            value={filter}
            onChange={setFilter}
            label="Coupon status"
            options={TABS.map((t) => ({ ...t, count: counts[t.value] }))}
          />
        </div>
        <div className="adm-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search code" />
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 1040 }}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Used</th>
                <th className="adm-num">Orders</th>
                <th className="adm-num">Sales</th>
                <th className="adm-num">Discount given</th>
                <th>Ends</th>
                <th>Status</th>
                <th className="adm-num">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length ? (
                <tr>
                  <td colSpan={9} className="adm-empty">
                    Loading coupons…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="adm-empty">
                    <strong>{debounced || filter !== "all" ? "No coupons match" : "No coupons yet"}</strong>
                    {debounced || filter !== "all"
                      ? "Try another code or tab."
                      : "Make a code like EID10 for a sale, or one for a customer who had a problem."}
                  </td>
                </tr>
              ) : (
                rows.map((c) => {
                  const lim = Number(c.usageLimit) || 0;
                  const pct = lim > 0 ? Math.min(100, Math.round((c.usedCount / lim) * 100)) : 0;
                  const ends = endsText(c);
                  const badge = STATUS_BADGE[c.displayStatus] || STATUS_BADGE.inactive;
                  return (
                    <tr key={c.id} style={loading ? { opacity: 0.6 } : undefined}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <span className="inline-flex items-center gap-1.5">
                          <Link href={`/coupons/${c.id}`} className="adm-link" style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                            {c.code}
                          </Link>
                          <button
                            type="button"
                            className="adm-icon-btn"
                            onClick={() => copyCode(c.code)}
                            aria-label={`Copy ${c.code}`}
                            title="Copy code"
                          >
                            <Copy aria-hidden className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      </td>
                      <td style={{ maxWidth: 300 }}>
                        <div style={{ fontWeight: 500 }}>{couponSummary(c)}</div>
                        <div className="adm-muted" style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {couponConditions(c)}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap", minWidth: 110 }}>
                        <span className="tabular-nums">
                          {c.usedCount}
                          {lim > 0 ? ` of ${lim}` : ""}
                        </span>
                        {lim > 0 ? (
                          <div className="adm-meter" aria-hidden>
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        ) : (
                          <div className="adm-muted" style={{ fontSize: 12 }}>
                            No limit
                          </div>
                        )}
                      </td>
                      <td className="adm-num">{c.orders}</td>
                      <td className="adm-num" style={{ fontWeight: 600 }}>
                        {formatAdminPrice(c.sales)}
                      </td>
                      <td className="adm-num adm-muted">{formatAdminPrice(c.discountGiven)}</td>
                      <td style={{ whiteSpace: "nowrap", color: ends.warn ? "var(--a-warn)" : undefined }} className={ends.warn ? "" : "adm-muted"}>
                        {ends.text}
                      </td>
                      <td>
                        <span className={`adm-badge ${badge.cls}`}>{badge.label}</span>
                      </td>
                      <td className="adm-num">
                        <div className="adm-actions" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                          <Link href={`/coupons/${c.id}`} className="adm-btn adm-btn-sm">
                            Edit
                          </Link>
                          <MoreMenu>
                            <button type="button" role="menuitem" onClick={() => copyCode(c.code)}>
                              Copy code
                            </button>
                            <button type="button" role="menuitem" onClick={() => copyShareLink(c.code)}>
                              Copy share link
                            </button>
                            {c.status === "inactive" ? (
                              <button type="button" role="menuitem" disabled={busyId === c.id} onClick={() => setOn(c, true)}>
                                Turn on
                              </button>
                            ) : (
                              <button type="button" role="menuitem" disabled={busyId === c.id} onClick={() => setOn(c, false)}>
                                Turn off
                              </button>
                            )}
                            <Link role="menuitem" href={`/coupons/new?copy=${c.id}`}>
                              Make a copy
                            </Link>
                            {c.orders > 0 ? (
                              <Link role="menuitem" href={`/orders?q=${encodeURIComponent(c.code)}`}>
                                See orders that used it
                              </Link>
                            ) : null}
                            <button type="button" role="menuitem" className="adm-menu-crit" disabled={busyId === c.id} onClick={() => remove(c)}>
                              Delete
                            </button>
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
        <div className="adm-card-foot">
          {rows.length} {rows.length === 1 ? "coupon" : "coupons"}
          {stats?.usedToday ? ` · used ${stats.usedToday} times today` : ""}
        </div>
      </div>
    </AdminPage>
  );
}
