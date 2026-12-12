/**
 * Invoices list — preview loads full invoice; edit link to change items/rates.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { formatAdminPrice } from "@/lib/currency";
import { getInvoiceStoreMeta } from "@/lib/invoiceStoreMeta";
import { downloadInvoicePdf, printInvoice } from "@/lib/downloadInvoicePdf";
import { InvoicePreviewFrame } from "@/components/invoices/InvoicePreviewFrame";
import { AdminPage, PageHeader, SearchInput, Pager, MoreMenu, StatRow, Segmented } from "@/components/ui/AdminPage";
import { openWhatsApp } from "@/components/orders/OrderWhatsAppButton";
import { downloadCsv } from "@/lib/downloadCsv";
import { Download } from "lucide-react";

const PAY_TABS = [
  { value: "all", label: "All" },
  { value: "unpaid", label: "Not paid" },
  { value: "partial", label: "Part paid" },
  { value: "paid", label: "Paid" },
];

const PAY_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "jazzcash", label: "JazzCash" },
  { value: "easypaisa", label: "Easypaisa" },
  { value: "bankTransfer", label: "Bank transfer" },
  { value: "meezan", label: "Meezan Bank" },
  { value: "hbl", label: "HBL" },
  { value: "ubl", label: "UBL" },
  { value: "other", label: "Other" },
];

function invoiceDue(inv) {
  const ps = inv?.paymentStatus || "unpaid";
  return (ps === "partial" || ps === "unpaid") && Number(inv?.remainingBalance) > 0 ? Number(inv.remainingBalance) : 0;
}

/** Plain WhatsApp message with the bill, for the customer. */
export function invoiceWhatsAppText(inv, storeName = "Crazzycars.pk") {
  const first = String(inv?.customer?.name || "").trim().split(/\s+/)[0];
  const lines = (inv?.items || []).map((i) => `• ${i.name} × ${i.quantity} — ${formatAdminPrice(i.total ?? i.unitPrice * i.quantity)}`);
  const total = Number(inv?.pricing?.total) || 0;
  const paid = Number(inv?.amountPaid) || 0;
  const due = invoiceDue(inv);
  const out = [`Assalam o Alaikum${first ? ` ${first}` : ""},`, "", `Your bill from ${storeName}: invoice ${inv?.invoiceNumber || ""}`, ...lines, ""];
  out.push(`Total: ${formatAdminPrice(total)}`);
  if (paid > 0) out.push(`Paid: ${formatAdminPrice(paid)}`);
  out.push(due > 0 ? `Still to pay: ${formatAdminPrice(due)}` : "Fully paid. Thank you!");
  return out.join("\n");
}

function RecordPaymentModal({ inv, onClose, onSaved }) {
  const due = invoiceDue(inv);
  const [amount, setAmount] = useState(String(due || ""));
  const [method, setMethod] = useState(PAY_METHODS.some((m) => m.value === inv.paymentMethod) ? inv.paymentMethod : "cash");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e) {
    e.preventDefault();
    const n = Number(amount);
    if (!(n > 0)) {
      toast.error("Enter the amount received.");
      return;
    }
    if (n > due + 0.009) {
      toast.error(`That's more than what's left (${formatAdminPrice(due)}).`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/invoices/${inv.id}/payments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: n, method, note }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.error || "Could not save the payment.");
        return;
      }
      toast.success(`${formatAdminPrice(n)} recorded on ${inv.invoiceNumber}`);
      onSaved();
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Record payment">
      <form onSubmit={save} className="adm-card w-full max-w-sm" style={{ padding: 20 }}>
        <h2 className="adm-card-title">Record payment</h2>
        <p className="adm-card-sub" style={{ marginTop: 2 }}>
          {inv.invoiceNumber} · {inv.customer?.name || "Customer"} · {formatAdminPrice(due)} left to pay
        </p>
        <div className="mt-4 grid gap-3">
          <label className="adm-field">
            <span className="adm-label">Amount received (Rs)</span>
            <input className="adm-input" type="number" min="1" step="1" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </label>
          <label className="adm-field">
            <span className="adm-label">Paid by</span>
            <select className="adm-select" value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAY_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            <span className="adm-label">Note (optional)</span>
            <input className="adm-input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. paid at the shop" />
          </label>
        </div>
        <div className="adm-actions mt-4" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="adm-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save payment"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function InvoicesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const customerIdFilter = searchParams.get("customerId") || "";
  const customerNameHint = searchParams.get("customerName") || "";

  const [invoices, setInvoices] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [payTab, setPayTab] = useState("all");
  const [range, setRange] = useState("any");
  const [stats, setStats] = useState(null);
  const [payFor, setPayFor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [storeMeta, setStoreMeta] = useState(null);
  const [previewInv, setPreviewInv] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [creatingOrderId, setCreatingOrderId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debounced, customerIdFilter, payTab, range]);

  useEffect(() => {
    getInvoiceStoreMeta().then(setStoreMeta).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (debounced) params.set("search", debounced);
      if (customerIdFilter) params.set("customerId", customerIdFilter);
      if (payTab !== "all") params.set("status", payTab);
      if (range !== "any") params.set("range", range);
      const res = await fetch(`/api/invoices?${params}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setInvoices([]);
        return;
      }
      setInvoices(json.invoices || []);
      setTotal(json.total || 0);
      setTotalPages(json.totalPages || 1);
      if (json.stats) setStats(json.stats);
    } catch {
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  }, [page, debounced, customerIdFilter, payTab, range]);

  function exportCsv() {
    const params = new URLSearchParams({ format: "csv" });
    if (debounced) params.set("search", debounced);
    if (customerIdFilter) params.set("customerId", customerIdFilter);
    if (payTab !== "all") params.set("status", payTab);
    if (range !== "any") params.set("range", range);
    void downloadCsv(`/api/invoices?${params}`, "invoices.csv");
  }

  async function sendWhatsApp(inv) {
    if (!inv.customer?.phone) {
      toast.error("This invoice has no phone number.");
      return;
    }
    try {
      const full = inv.items ? inv : await loadFullInvoice(inv);
      const ok = openWhatsApp(inv.customer.phone, invoiceWhatsAppText(full, storeMeta?.storeName || "Crazzycars.pk"));
      if (!ok) toast.error("Could not open WhatsApp for that number.");
    } catch (err) {
      toast.error(err.message || "Could not open WhatsApp.");
    }
  }

  useEffect(() => {
    load();
  }, [load]);

  async function openPreview(inv) {
    setPreviewLoading(true);
    setPreviewInv(null);
    try {
      const res = await fetch(`/api/invoices/${inv.id}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success || !json.invoice) {
        toast.error(json.error || "Could not load invoice for preview.");
        return;
      }
      setPreviewInv(json.invoice);
    } catch {
      toast.error("Could not load invoice for preview.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function loadFullInvoice(inv) {
    const res = await fetch(`/api/invoices/${inv.id}`, { credentials: "include" });
    const json = await res.json();
    if (!res.ok || !json.success || !json.invoice) {
      throw new Error(json.error || "Could not load invoice.");
    }
    return json.invoice;
  }

  function handlePrint(inv) {
    try {
      printInvoice(inv, storeMeta || {});
      toast.success("Print dialog opened.");
    } catch {
      toast.error("Could not print invoice.");
    }
  }

  async function handleDownloadPdf(inv) {
    const toastId = toast.loading("Preparing PDF…");
    try {
      await downloadInvoicePdf(inv, storeMeta || {});
      toast.success("PDF downloaded.", { id: toastId });
    } catch {
      toast.error("Could not download PDF.", { id: toastId });
    }
  }

  async function handleDelete(inv) {
    if (
      !confirm(
        `Delete invoice ${inv.invoiceNumber}? This cannot be undone. Stock will be restored for catalog items.`
      )
    ) {
      return;
    }
    setDeletingId(inv.id);
    try {
      const res = await fetch(`/api/invoices/${inv.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Delete failed");
      toast.success(json.message || "Invoice deleted.");
      if (previewInv?.id === inv.id) setPreviewInv(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not delete invoice.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAddToOrders(inv) {
    if (inv.linkedOrderId) {
      router.push(`/orders/${inv.linkedOrderId}`);
      return;
    }
    if (
      !confirm(
        `Add invoice ${inv.invoiceNumber} to Orders?\n\nCreates a linked order for packing / Postex. Stock was already deducted when the invoice was saved.`
      )
    ) {
      return;
    }
    setCreatingOrderId(inv.id);
    const toastId = toast.loading("Creating order…");
    try {
      const res = await fetch(`/api/invoices/${inv.id}/create-order`, {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Could not create order.");
      const orderId = json.order?.id;
      const orderNumber = json.order?.orderNumber || "";
      toast.success(
        json.alreadyLinked
          ? `Already linked to ${orderNumber || "order"}.`
          : `Order ${orderNumber} created.`,
        { id: toastId }
      );
      setInvoices((prev) =>
        prev.map((row) =>
          row.id === inv.id
            ? {
                ...row,
                linkedOrderId: orderId || row.linkedOrderId,
                linkedOrderNumber: orderNumber || row.linkedOrderNumber,
              }
            : row
        )
      );
      if (previewInv?.id === inv.id) {
        setPreviewInv((p) =>
          p
            ? {
                ...p,
                linkedOrderId: orderId || p.linkedOrderId,
                linkedOrderNumber: orderNumber || p.linkedOrderNumber,
              }
            : p
        );
      }
      if (orderId) router.push(`/orders/${orderId}`);
    } catch (err) {
      toast.error(err.message || "Could not create order.", { id: toastId });
    } finally {
      setCreatingOrderId(null);
    }
  }

  const subtitle = customerIdFilter
    ? `Invoices for ${customerNameHint || "this customer"}.`
    : "Bills made in the shop or over the phone. They stay separate from website orders until you add them.";

  const counts = stats?.counts || {};

  return (
    <AdminPage wide>
      <PageHeader
        title="Invoices"
        subtitle={subtitle}
        actions={
          <>
            {customerIdFilter ? (
              <>
                <Link href={`/customers/${customerIdFilter}`} className="adm-btn">
                  Customer profile
                </Link>
                <Link href="/invoices" className="adm-btn">
                  Show all invoices
                </Link>
              </>
            ) : null}
            <button type="button" className="adm-btn" onClick={exportCsv} title="Download the invoices in this view as a spreadsheet">
              <Download aria-hidden />
              Export
            </button>
            <Link href="/invoices/new" className="adm-btn adm-btn-primary">
              New invoice
            </Link>
          </>
        }
      />

      <StatRow
        items={[
          {
            label: "Total billed",
            value: stats ? formatAdminPrice(stats.invoiced) : "—",
            note: stats ? `${stats.count} ${stats.count === 1 ? "invoice" : "invoices"}` : undefined,
          },
          { label: "Received", value: stats ? formatAdminPrice(stats.received) : "—" },
          {
            label: "Still to collect",
            value: stats ? formatAdminPrice(stats.due) : "—",
            tone: stats?.due > 0 ? "crit" : undefined,
            note: stats ? `${(counts.unpaid || 0) + (counts.partial || 0)} not fully paid` : undefined,
          },
          { label: "Billed this month", value: stats ? formatAdminPrice(stats.thisMonth) : "—" },
        ]}
      />

      <div className="adm-card">
        <div className="adm-toolbar" style={{ borderBottom: "1px solid var(--a-border)" }}>
          <Segmented
            value={payTab}
            onChange={setPayTab}
            label="Payment"
            options={PAY_TABS.map((t) => ({ ...t, count: counts[t.value] }))}
          />
        </div>
        <div className="adm-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search invoice number, customer or phone" />
          <select className="adm-select" aria-label="Date" value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="any">Any date</option>
            <option value="today">Today</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="month">This month</option>
            <option value="lastmonth">Last month</option>
          </select>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 980 }}>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Date</th>
                <th className="adm-num">Amount</th>
                <th>Payment</th>
                <th className="adm-num">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="adm-empty">
                    Loading invoices…
                  </td>
                </tr>
              ) : !invoices.length ? (
                <tr>
                  <td colSpan={7} className="adm-empty">
                    <strong>{debounced || payTab !== "all" || range !== "any" ? "No invoices match" : "No invoices yet"}</strong>
                    {debounced || payTab !== "all" || range !== "any"
                      ? "Try a different number, name or phone."
                      : "Make one for a walk-in or phone sale with New invoice."}
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const ps = inv.paymentStatus || "unpaid";
                  const due = invoiceDue(inv);
                  const city = inv.billingAddress?.city || "";
                  const itemCount = (inv.items || []).reduce((n, i) => n + (Number(i.quantity) || 0), 0);
                  return (
                    <tr key={inv.id}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <button type="button" className="adm-link" onClick={() => openPreview(inv)}>
                          {inv.invoiceNumber}
                        </button>
                        {inv.linkedOrderId ? (
                          <div style={{ fontSize: 12 }}>
                            <Link href={`/orders/${inv.linkedOrderId}`} className="adm-muted">
                              Order {inv.linkedOrderNumber || ""}
                            </Link>
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {inv.customerId ? (
                          <Link href={`/customers/${inv.customerId}`} className="adm-link">
                            {inv.customer?.name || "Customer"}
                          </Link>
                        ) : (
                          <span style={{ fontWeight: 550 }}>{inv.customer?.name || "Walk-in"}</span>
                        )}
                        {inv.customer?.phone || city ? (
                          <div className="adm-muted" style={{ fontSize: 12 }}>
                            {[inv.customer?.phone, city].filter(Boolean).join(" · ")}
                          </div>
                        ) : null}
                      </td>
                      <td style={{ maxWidth: 280 }}>
                        <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={(inv.items || []).map((i) => `${i.name} × ${i.quantity}`).join("\n")}>
                          {inv.items?.[0]?.name || "—"}
                        </div>
                        {itemCount > 1 || (inv.items || []).length > 1 ? (
                          <div className="adm-muted" style={{ fontSize: 12 }}>
                            {itemCount} items
                          </div>
                        ) : null}
                      </td>
                      <td className="adm-muted" style={{ whiteSpace: "nowrap" }}>
                        {inv.createdAt
                          ? new Date(inv.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })
                          : "—"}
                      </td>
                      <td className="adm-num">
                        <span style={{ fontWeight: 600 }}>{formatAdminPrice(inv.pricing?.total)}</span>
                        {due ? (
                          <div style={{ fontSize: 12, color: "var(--a-warn)" }}>Due {formatAdminPrice(due)}</div>
                        ) : null}
                      </td>
                      <td>
                        <span
                          className={`adm-badge ${
                            ps === "paid" ? "adm-badge-ok" : ps === "partial" ? "adm-badge-warn" : ""
                          }`}
                        >
                          {ps === "paid" ? "Paid" : ps === "partial" ? "Part paid" : "Not paid"}
                        </span>
                      </td>
                      <td className="adm-num">
                        <div className="adm-actions" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                          {due > 0 ? (
                            <button type="button" className="adm-btn adm-btn-sm" onClick={() => setPayFor(inv)}>
                              Record payment
                            </button>
                          ) : null}
                          <Link href={`/invoices/${inv.id}`} className="adm-btn adm-btn-sm">
                            Edit
                          </Link>
                          <button
                            type="button"
                            className="adm-btn adm-btn-sm"
                            onClick={async () => {
                              try {
                                const full = await loadFullInvoice(inv);
                                await handleDownloadPdf(full);
                              } catch (err) {
                                toast.error(err.message || "Could not download PDF.");
                              }
                            }}
                          >
                            PDF
                          </button>
                          <MoreMenu>
                              <button type="button" role="menuitem" onClick={() => openPreview(inv)}>
                                Preview
                              </button>
                              {inv.customer?.phone ? (
                                <button type="button" role="menuitem" onClick={() => void sendWhatsApp(inv)}>
                                  Send on WhatsApp
                                </button>
                              ) : null}
                              <Link role="menuitem" href={`/invoices/new?copyFrom=${inv.id}`}>
                                Make a copy
                              </Link>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={async () => {
                                  try {
                                    const full = await loadFullInvoice(inv);
                                    handlePrint(full);
                                  } catch (err) {
                                    toast.error(err.message || "Could not print.");
                                  }
                                }}
                              >
                                Print
                              </button>
                              {inv.customerId ? (
                                <Link
                                  role="menuitem"
                                  href={`/invoices?customerId=${inv.customerId}&customerName=${encodeURIComponent(inv.customer?.name || "")}`}
                                >
                                  All invoices for this customer
                                </Link>
                              ) : null}
                              {inv.linkedOrderId ? null : (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={creatingOrderId === inv.id}
                                  onClick={() => void handleAddToOrders(inv)}
                                >
                                  {creatingOrderId === inv.id ? "Adding…" : "Add to orders"}
                                </button>
                              )}
                              <button
                                type="button"
                                role="menuitem"
                                className="adm-menu-crit"
                                disabled={deletingId === inv.id}
                                onClick={() => void handleDelete(inv)}
                              >
                                {deletingId === inv.id ? "Deleting…" : "Delete"}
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
        <Pager
          page={page}
          totalPages={totalPages}
          onPage={setPage}
          summary={`${total} ${total === 1 ? "invoice" : "invoices"}${totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}`}
        />
      </div>

      {payFor ? (
        <RecordPaymentModal
          inv={payFor}
          onClose={() => setPayFor(null)}
          onSaved={() => {
            setPayFor(null);
            void load();
          }}
        />
      ) : null}

      {previewLoading ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <p className="rounded-xl bg-white px-6 py-4 text-sm font-semibold shadow-lg">Loading preview…</p>
        </div>
      ) : null}

      {previewInv ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Preview · {previewInv.invoiceNumber}
                </h2>
                <p className="text-xs text-slate-400">Full invoice with logo, items &amp; totals</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/invoices/${previewInv.id}`}
                  className="adm-btn adm-btn-sm"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => handlePrint(previewInv)}
                  className="adm-btn adm-btn-sm"
                >
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(previewInv)}
                  className="adm-btn adm-btn-sm adm-btn-primary"
                >
                  Download PDF
                </button>
                {previewInv.linkedOrderId ? (
                  <Link
                    href={`/orders/${previewInv.linkedOrderId}`}
                    className="adm-btn adm-btn-sm"
                  >
                    View order
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={creatingOrderId === previewInv.id}
                    onClick={() => void handleAddToOrders(previewInv)}
                    className="adm-btn adm-btn-sm"
                  >
                    {creatingOrderId === previewInv.id ? "Adding…" : "Add to orders"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={deletingId === previewInv.id}
                  onClick={() => void handleDelete(previewInv)}
                  className="adm-btn adm-btn-sm adm-btn-critical"
                >
                  {deletingId === previewInv.id ? "Deleting…" : "Delete"}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInv(null)}
                  className="adm-btn adm-btn-sm"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-3 dark:bg-slate-950">
              <InvoicePreviewFrame
                invoice={previewInv}
                storeMeta={storeMeta}
                className="min-h-[80vh] w-full rounded-lg bg-white shadow-sm"
                style={{ height: "80vh" }}
                title={`Preview ${previewInv.invoiceNumber}`}
              />
            </div>
          </div>
        </div>
      ) : null}
    </AdminPage>
  );
}
