"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { formatAdminPrice } from "@/lib/currency";

export default function AccountLedgerPage() {
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerHits, setCustomerHits] = useState([]);
  const [searching, setSearching] = useState(false);
  const [customer, setCustomer] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [ar, setAr] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = customerQuery.trim();
    if (q.length < 2 || customer) {
      if (!customer) setCustomerHits([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/customers?search=${encodeURIComponent(q)}&limit=12`, {
          credentials: "include",
        });
        const json = await res.json();
        const rows = Array.isArray(json.data) ? json.data : Array.isArray(json.customers) ? json.customers : [];
        setCustomerHits(
          rows.map((c) => ({
            id: String(c.id || c._id),
            name: c.name || "",
            phone: c.phone || "",
            email: c.email || "",
          }))
        );
      } catch {
        setCustomerHits([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [customerQuery, customer]);

  const loadLedger = useCallback(
    async (customerId, range = {}) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (range.from) params.set("from", range.from);
        if (range.to) params.set("to", range.to);
        const qs = params.toString();
        const [ledRes, arRes] = await Promise.all([
          fetch(`/api/customers/${customerId}/ledger${qs ? `?${qs}` : ""}`, { credentials: "include" }),
          fetch(`/api/customers/${customerId}/ledger?mode=ar`, { credentials: "include" }),
        ]);
        const ledJson = await ledRes.json();
        const arJson = await arRes.json();
        if (!ledRes.ok || !ledJson.success) throw new Error(ledJson.error || "Could not load ledger");
        setLedger(ledJson);
        if (arRes.ok && arJson.success) setAr(arJson.ar || null);
        if (ledJson.customer) {
          setCustomer({
            id: ledJson.customer.id,
            name: ledJson.customer.name,
            phone: ledJson.customer.phone,
            email: ledJson.customer.email,
          });
        }
      } catch (e) {
        toast.error(e.message || "Failed to load ledger");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  function pickCustomer(c) {
    setCustomer(c);
    setCustomerQuery(c.name || c.phone || "");
    setCustomerHits([]);
    void loadLedger(c.id, { from, to });
  }

  function applyRange(e) {
    e.preventDefault();
    if (!customer?.id) {
      toast.error("Select a customer first.");
      return;
    }
    void loadLedger(customer.id, { from, to });
  }

  const rows = Array.isArray(ledger?.rows)
    ? ledger.rows
    : Array.isArray(ledger?.entries)
      ? ledger.entries
      : Array.isArray(ledger?.lines)
        ? ledger.lines
        : [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Account ledger</h1>
          <p className="mt-1 text-sm text-slate-500">
            Shopkeeper AR: invoices, receipts, and running balance.
          </p>
        </div>
        <Link href="/accounts/receive" className="text-sm font-semibold text-[#1A7A4C] hover:underline">
          Receive payment →
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="relative max-w-xl">
          <label className="block text-xs font-medium text-slate-500">
            Customer
            <input
              type="search"
              value={customerQuery}
              onChange={(e) => {
                setCustomer(null);
                setLedger(null);
                setAr(null);
                setCustomerQuery(e.target.value);
              }}
              placeholder="Search by name, phone, or email…"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-950"
            />
          </label>
          {searching ? <p className="mt-1 text-xs text-slate-400">Searching…</p> : null}
          {customerHits.length > 0 && !customer ? (
            <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-600 dark:bg-slate-900">
              {customerHits.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => pickCustomer(c)}
                    className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  >
                    <span className="font-medium">{c.name || "Customer"}</span>
                    <span className="text-xs text-slate-400">
                      {c.phone || "—"} · {c.email || "—"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {customer ? (
          <form onSubmit={applyRange} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-xs font-medium text-slate-500">
              From
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1 block rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950"
              />
            </label>
            <label className="text-xs font-medium text-slate-500">
              To
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="mt-1 block rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-950"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-white dark:text-slate-900"
            >
              Refresh
            </button>
            <Link
              href={`/customers/${customer.id}`}
              className="text-sm font-semibold text-[#1A7A4C] hover:underline"
            >
              Customer profile
            </Link>
          </form>
        ) : null}

        {ar ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Invoice outstanding" value={formatAdminPrice(ar.invoiceOutstanding)} />
            <Stat label="Unallocated credit" value={formatAdminPrice(ar.credit)} />
            <Stat label="Net outstanding" value={formatAdminPrice(ar.outstanding)} accent />
            <Stat label="Open bills" value={String((ar.openInvoices || []).length)} />
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Ledger</h2>
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading…</p>
        ) : !customer ? (
          <p className="py-10 text-center text-sm text-slate-400">Select a customer to view the ledger.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Ref</th>
                  <th className="py-2 pr-3">Particular</th>
                  <th className="py-2 pr-3 text-right">Debit</th>
                  <th className="py-2 pr-3 text-right">Credit</th>
                  <th className="py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No ledger rows in this range.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, i) => (
                    <tr key={row.id || row._id || i} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="py-2 pr-3 text-slate-500">
                        {row.date || row.paidAt || row.createdAt
                          ? new Date(row.date || row.paidAt || row.createdAt).toLocaleDateString("en-PK")
                          : "—"}
                      </td>
                      <td className="py-2 pr-3 capitalize">{row.type || row.kind || "—"}</td>
                      <td className="py-2 pr-3 font-medium">
                        {row.voucherNo || row.ref || row.invoiceNumber || row.receiptNumber || "—"}
                      </td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                        {row.particular || row.note || row.description || "—"}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {Number(row.debit) > 0 ? formatAdminPrice(row.debit) : "—"}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {Number(row.credit) > 0 ? formatAdminPrice(row.credit) : "—"}
                      </td>
                      <td className="py-2 text-right font-semibold">
                        {row.balance != null ? formatAdminPrice(row.balance) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {ledger?.closingBalance != null || ledger?.openingBalance != null ? (
              <p className="mt-3 text-xs text-slate-500">
                {ledger.openingBalance != null ? (
                  <>Opening {formatAdminPrice(ledger.openingBalance)} · </>
                ) : null}
                {ledger.closingBalance != null ? <>Closing {formatAdminPrice(ledger.closingBalance)}</> : null}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-3 dark:border-slate-800 dark:bg-slate-950/40">
      <p className="text-[11px] uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-sm font-bold ${accent ? "text-[#C41E1E]" : "text-slate-900 dark:text-white"}`}>
        {value}
      </p>
    </div>
  );
}
