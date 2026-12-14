"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { formatAdminPrice } from "@/lib/currency";

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "cod", label: "COD collected" },
  { value: "jazzcash", label: "JazzCash" },
  { value: "easypaisa", label: "Easypaisa" },
  { value: "bankTransfer", label: "Bank transfer" },
  { value: "hbl", label: "HBL" },
  { value: "meezan", label: "Meezan" },
  { value: "ubl", label: "UBL" },
  { value: "other", label: "Other (manual)" },
];

export default function ReceivePaymentPage() {
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerHits, setCustomerHits] = useState([]);
  const [searching, setSearching] = useState(false);
  const [customer, setCustomer] = useState(null);
  const [ar, setAr] = useState(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [particular, setParticular] = useState("");
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [recent, setRecent] = useState([]);

  const loadAr = useCallback(async (customerId) => {
    const res = await fetch(`/api/customers/${customerId}/ledger?mode=ar`, { credentials: "include" });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || "Could not load account");
    setAr(json.ar || null);
    return json;
  }, []);

  const loadRecent = useCallback(async (customerId) => {
    const q = customerId ? `?customerId=${customerId}&limit=20` : "?limit=20";
    const res = await fetch(`/api/receipts${q}`, { credentials: "include" });
    const json = await res.json();
    if (res.ok && json.success) setRecent(json.receipts || []);
  }, []);

  useEffect(() => {
    void loadRecent("");
  }, [loadRecent]);

  useEffect(() => {
    const q = customerQuery.trim();
    if (q.length < 2) {
      setCustomerHits([]);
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
  }, [customerQuery]);

  async function pickCustomer(c) {
    setCustomer(c);
    setCustomerQuery(c.name || c.phone || "");
    setCustomerHits([]);
    try {
      await loadAr(c.id);
      await loadRecent(c.id);
    } catch (e) {
      toast.error(e.message || "Could not load AR");
    }
  }

  function clearCustomer() {
    setCustomer(null);
    setAr(null);
    setCustomerQuery("");
    void loadRecent("");
  }

  async function submit(e) {
    e.preventDefault();
    if (!customer?.id) {
      toast.error("Select a customer first.");
      return;
    }
    const amt = Number(amount);
    if (!(amt > 0)) {
      toast.error("Enter an amount greater than 0.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/receipts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customer.id,
          amount: amt,
          method,
          note,
          particular,
          paidAt,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Could not record payment");
      toast.success(json.message || "Payment received.");
      setAmount("");
      setNote("");
      setParticular("");
      setAr(json.ar || null);
      await loadRecent(customer.id);
    } catch (err) {
      toast.error(err.message || "Failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Receive payment</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manual shopkeeper receipts only (cash, JazzCash, bank). Allocates to open invoices FIFO.
          </p>
        </div>
        <Link
          href="/accounts/ledger"
          className="text-sm font-semibold text-[#1A7A4C] hover:underline"
        >
          Open account ledger →
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <form
          onSubmit={submit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:col-span-3"
        >
          <div className="relative">
            <label className="block text-xs font-medium text-slate-500">
              Customer / shopkeeper
              <input
                type="search"
                value={customerQuery}
                onChange={(e) => setCustomerQuery(e.target.value)}
                placeholder="Search by name, phone, or email…"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-950"
              />
            </label>
            {searching ? <p className="mt-1 text-xs text-slate-400">Searching…</p> : null}
            {customerHits.length > 0 ? (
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
              <span>
                <strong>{customer.name}</strong> · {customer.phone || "no phone"}
              </span>
              <button type="button" onClick={clearCustomer} className="font-semibold underline">
                Clear
              </button>
            </div>
          ) : null}

          {ar ? (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-center text-xs dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <p className="text-slate-400">Open bills</p>
                <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                  {formatAdminPrice(ar.invoiceOutstanding)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Credit</p>
                <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                  {formatAdminPrice(ar.credit)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Outstanding</p>
                <p className="mt-1 text-sm font-bold text-[#C41E1E]">
                  {formatAdminPrice(ar.outstanding)}
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-500">
              Amount (PKR) *
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-950"
                required
              />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              Method *
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-950"
              >
                {METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-500">
              Date
              <input
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-950"
              />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              Particular
              <input
                value={particular}
                onChange={(e) => setParticular(e.target.value)}
                placeholder="e.g. shop visit / advance"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-950"
              />
            </label>
            <label className="block text-xs font-medium text-slate-500 sm:col-span-2">
              Note
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-950"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving || !customer}
            className="w-full rounded-xl bg-[#1A7A4C] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Record payment"}
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {customer ? "Open invoices" : "How it works"}
          </h2>
          {customer && ar ? (
            <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
              {(ar.openInvoices || []).length === 0 ? (
                <li className="text-slate-400">No open invoices — payment will sit as credit.</li>
              ) : (
                ar.openInvoices.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800"
                  >
                    <Link href={`/invoices/${inv.id}`} className="font-medium text-[#1A7A4C] hover:underline">
                      {inv.invoiceNumber || inv.id}
                    </Link>
                    <span className="font-semibold">{formatAdminPrice(inv.remaining)}</span>
                  </li>
                ))
              )}
            </ul>
          ) : (
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-slate-600 dark:text-slate-300">
              <li>Find the customer / shopkeeper.</li>
              <li>Enter cash or transfer amount (manual methods only).</li>
              <li>System applies payment to oldest open invoices first.</li>
            </ol>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent receipts</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-3">Receipt</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Method</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No receipts yet.
                  </td>
                </tr>
              ) : (
                recent.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-3 font-medium">{r.receiptNumber}</td>
                    <td className="py-2 pr-3">
                      {r.customerId ? (
                        <Link href={`/customers/${r.customerId}`} className="text-[#1A7A4C] hover:underline">
                          {r.customerName || "Customer"}
                        </Link>
                      ) : (
                        r.customerName || "—"
                      )}
                    </td>
                    <td className="py-2 pr-3 capitalize">{r.method}</td>
                    <td className="py-2 pr-3 font-semibold">{formatAdminPrice(r.amount)}</td>
                    <td className="py-2 text-slate-500">
                      {r.paidAt ? new Date(r.paidAt).toLocaleDateString("en-PK") : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
