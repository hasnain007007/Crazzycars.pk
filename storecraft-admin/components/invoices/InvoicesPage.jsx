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
import { AdminPage, PageHeader, SearchInput, Pager, MoreMenu } from "@/components/ui/AdminPage";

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
  }, [debounced, customerIdFilter]);

  useEffect(() => {
    getInvoiceStoreMeta().then(setStoreMeta).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (debounced) params.set("search", debounced);
      if (customerIdFilter) params.set("customerId", customerIdFilter);
      const res = await fetch(`/api/invoices?${params}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setInvoices([]);
        return;
      }
      setInvoices(json.invoices || []);
      setTotal(json.total || 0);
      setTotalPages(json.totalPages || 1);
    } catch {
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  }, [page, debounced, customerIdFilter]);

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

  return (
    <AdminPage>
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
            <Link href="/invoices/new" className="adm-btn adm-btn-primary">
              New invoice
            </Link>
          </>
        }
      />

      <div className="adm-card">
        <div className="adm-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search invoice number, customer or phone" />
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table" style={{ minWidth: 820 }}>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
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
                  <td colSpan={6} className="adm-empty">
                    Loading invoices…
                  </td>
                </tr>
              ) : !invoices.length ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    <strong>{debounced ? "No invoices match" : "No invoices yet"}</strong>
                    {debounced
                      ? "Try a different number, name or phone."
                      : "Make one for a walk-in or phone sale with New invoice."}
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const ps = inv.paymentStatus || "unpaid";
                  const due =
                    (ps === "partial" || ps === "unpaid") && Number(inv.remainingBalance) > 0
                      ? Number(inv.remainingBalance)
                      : 0;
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
                        {inv.customer?.phone ? (
                          <div className="adm-muted" style={{ fontSize: 12 }}>
                            {inv.customer.phone}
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
