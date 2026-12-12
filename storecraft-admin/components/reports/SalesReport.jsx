"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download } from "lucide-react";
import { AdminPage, PageHeader, StatRow, Segmented } from "@/components/ui/AdminPage";
import { formatAdminPrice } from "@/lib/currency";
import { karachiDayKey, shiftDayKey } from "@/lib/karachiDay";

const ORDER_STATUSES = [
  { value: "all", label: "All sales (not cancelled or returned)" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "processing", label: "Processing" },
  { value: "packed", label: "Packed" },
  { value: "shipped", label: "Dispatched" },
  { value: "delivered", label: "Delivered" },
  { value: "returned", label: "Returned" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
  { value: "disputed", label: "Disputed" },
];

/** One series colour (same blue as the dashboard chart); reads on light and dark cards. */
const SERIES = "#257de0";

function formatMoney(n) {
  return formatAdminPrice(Number(n) || 0);
}

function shortMoney(n) {
  const v = Number(n) || 0;
  if (v >= 1e7) return `${(v / 1e7).toFixed(1).replace(/\.0$/, "")} cr`;
  if (v >= 1e5) return `${(v / 1e5).toFixed(1).replace(/\.0$/, "")} lac`;
  if (v >= 1e3) return `${Math.round(v / 1e3)}k`;
  return String(Math.round(v));
}

function dayLabel(key) {
  if (!key) return "";
  const d = new Date(`${key}T12:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function weekdayLabel(key) {
  const d = new Date(`${key}T12:00:00Z`);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function presetRange(id) {
  const today = karachiDayKey(new Date());
  if (id === "7") return { from: shiftDayKey(today, -6), to: today };
  if (id === "30") return { from: shiftDayKey(today, -29), to: today };
  if (id === "90") return { from: shiftDayKey(today, -89), to: today };
  if (id === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  return null;
}

function defaultDateRange() {
  const toStr = karachiDayKey(new Date());
  const fromStr = shiftDayKey(toStr, -29);
  return { fromStr, toStr };
}

export function SalesReport() {
  const defaults = useMemo(() => defaultDateRange(), []);
  const [from, setFrom] = useState(defaults.fromStr);
  const [to, setTo] = useState(defaults.toStr);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    avgOrderValue: 0,
    topProduct: { name: "—", revenue: 0 },
  });
  const [byDay, setByDay] = useState([]);
  const [byCategory, setByCategory] = useState([]);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (status && status !== "all") p.set("status", status);
    return p.toString();
  }, [from, to, status]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/sales?${queryString}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error || "Could not load sales report.");
        return;
      }
      setSummary(
        json.summary || {
          totalRevenue: 0,
          totalOrders: 0,
          avgOrderValue: 0,
          topProduct: { name: "—", revenue: 0 },
        }
      );
      setByDay(json.byDay || []);
      setByCategory(json.byCategory || []);
    } catch {
      toast.error("Network error.");
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    load();
  }, [load]);

  const barData = useMemo(
    () =>
      (byDay || []).map((d) => ({
        date: d.date,
        revenue: Number(d.revenue) || 0,
        orders: d.orders || 0,
      })),
    [byDay]
  );

  const pieData = useMemo(
    () =>
      (byCategory || []).map((c) => ({
        name: c.name || "—",
        value: Number(c.revenue) || 0,
        count: c.count || 0,
      })),
    [byCategory]
  );

  function downloadCsv() {
    const lines = [["Date", "Orders", "Revenue", "Avg order value"]];
    for (const d of byDay || []) {
      lines.push([
        d.date,
        String(d.orders ?? ""),
        String(d.revenue ?? ""),
        String(d.avg ?? ""),
      ]);
    }
    const blob = new Blob([lines.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-report-${from || "from"}-${to || "to"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV downloaded.");
  }

  const tp = summary.topProduct || {};
  const activePreset = ["7", "30", "90", "month"].find((id) => {
    const r = presetRange(id);
    return r && r.from === from && r.to === to;
  });
  const catTotal = pieData.reduce((sum, c) => sum + c.value, 0);
  const catMax = Math.max(1, ...pieData.map((c) => c.value));
  const busiest = (byDay || []).reduce((best, d) => (!best || d.revenue > best.revenue ? d : best), null);
  const fade = { opacity: loading ? 0.55 : 1, transition: "opacity 0.15s" };

  return (
    <AdminPage>
      <PageHeader
        title="Sales report"
        subtitle="Money in from orders, day by day and by category. Cancelled and returned orders are left out unless you pick them."
        actions={
          <button type="button" onClick={downloadCsv} className="adm-btn" disabled={!byDay.length}>
            <Download aria-hidden />
            Download CSV
          </button>
        }
      />

      <div className="adm-card">
        <div className="adm-toolbar">
          <Segmented
            label="Date range"
            value={activePreset || ""}
            onChange={(id) => {
              const r = presetRange(id);
              if (r) {
                setFrom(r.from);
                setTo(r.to);
              }
            }}
            options={[
              { value: "7", label: "7 days" },
              { value: "30", label: "30 days" },
              { value: "90", label: "90 days" },
              { value: "month", label: "This month" },
            ]}
          />
          <label className="adm-actions" style={{ gap: 6 }}>
            <span className="adm-label">From</span>
            <input
              type="date"
              className="adm-input"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="adm-actions" style={{ gap: 6 }}>
            <span className="adm-label">To</span>
            <input
              type="date"
              className="adm-input"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <select
            className="adm-select"
            aria-label="Order status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            style={{ marginLeft: "auto" }}
          >
            {ORDER_STATUSES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={fade} aria-busy={loading}>
        <StatRow
          items={[
            { label: "Sales", value: formatMoney(summary.totalRevenue) },
            { label: "Orders", value: String(summary.totalOrders ?? 0) },
            { label: "Average order", value: formatMoney(summary.avgOrderValue) },
            {
              label: "Best-selling product",
              value: tp.name && tp.name !== "—" ? tp.name : "—",
              note:
                tp.name && tp.name !== "—"
                  ? `${formatMoney(tp.revenue)}${tp.count ? ` · ${tp.count} sold` : ""}`
                  : undefined,
            },
          ]}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" style={fade}>
        <section className="adm-card">
          <div className="adm-card-head">
            <div>
              <h2 className="adm-card-title">Sales by day</h2>
              <p className="adm-card-sub">
                {busiest && busiest.revenue > 0
                  ? `Best day: ${dayLabel(busiest.date)} with ${formatMoney(busiest.revenue)}`
                  : "No sales in this range yet."}
              </p>
            </div>
          </div>
          <div className="h-72 w-full px-2 pb-3 pt-4">
            {barData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 4, right: 12, left: 0, bottom: 0 }} barCategoryGap="18%">
                  <CartesianGrid vertical={false} stroke="var(--a-border)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={dayLabel}
                    tick={{ fontSize: 11, fill: "var(--a-faint)" }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={shortMoney}
                    tick={{ fontSize: 11, fill: "var(--a-faint)" }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--a-subdued)" }}
                    labelFormatter={weekdayLabel}
                    formatter={(v, _n, item) => [`${formatMoney(v)} · ${item?.payload?.orders ?? 0} orders`, "Sales"]}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid var(--a-border)",
                      background: "var(--a-surface)",
                      color: "var(--a-text)",
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="revenue" fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="adm-empty">No orders in this range.</div>
            )}
          </div>
        </section>

        <section className="adm-card">
          <div className="adm-card-head">
            <div>
              <h2 className="adm-card-title">Sales by category</h2>
              <p className="adm-card-sub">Based on the items inside each order.</p>
            </div>
          </div>
          {pieData.length === 0 || catTotal === 0 ? (
            <div className="adm-empty">No category sales in this range.</div>
          ) : (
            <ul className="adm-rank">
              {pieData.map((c) => (
                <li key={c.name}>
                  <div className="adm-rank-row">
                    <span className="adm-rank-name">{c.name}</span>
                    <span className="adm-rank-val">
                      {formatMoney(c.value)}
                      <span className="adm-muted"> · {Math.round((c.value / catTotal) * 100)}%</span>
                    </span>
                  </div>
                  <div className="adm-rank-track" aria-hidden>
                    <span style={{ width: `${Math.max(2, (c.value / catMax) * 100)}%`, background: SERIES }} />
                  </div>
                  <p className="adm-rank-note">{c.count} sold</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="adm-card" style={fade}>
        <div className="adm-card-head" style={{ paddingBottom: 12 }}>
          <h2 className="adm-card-title">Day by day</h2>
        </div>
        <div className="adm-table-wrap" style={{ borderTop: "1px solid var(--a-border)" }}>
          <table className="adm-table" style={{ minWidth: 480 }}>
            <thead>
              <tr>
                <th>Date</th>
                <th className="adm-num">Orders</th>
                <th className="adm-num">Sales</th>
                <th className="adm-num">Average order</th>
              </tr>
            </thead>
            <tbody>
              {(byDay || []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="adm-empty">
                    No orders in this range.
                  </td>
                </tr>
              ) : (
                [...byDay].reverse().map((d) => (
                  <tr key={d.date}>
                    <td style={{ whiteSpace: "nowrap" }}>{weekdayLabel(d.date)}</td>
                    <td className="adm-num">{d.orders}</td>
                    <td className="adm-num">{formatMoney(d.revenue)}</td>
                    <td className="adm-num adm-muted">{formatMoney(d.avg)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminPage>
  );
}
