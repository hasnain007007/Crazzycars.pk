/**
 * Customer lifecycle emails: resolve templates, send, record history.
 */
import { formatAdminPrice } from "@/lib/currency";
import { dbConnect } from "@/lib/db";
import { recordEmailSent, sendEmail } from "@/lib/email";
import { wrapEmailLayout } from "@/lib/emailLayout";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import {
  applyTemplateVars,
  DEFAULT_EMAIL_TEMPLATES,
  isSendableCustomerEmail,
  planOrderLifecycleEmails,
  resolveCustomerEmail,
} from "@/lib/orderEmailPlan";
import { storefrontTrackingUrl } from "@/lib/publicTracking";

function storeNameFrom(settings) {
  return (
    String(settings?.general?.storeName || "").trim() ||
    process.env.FROM_NAME ||
    process.env.NEXT_PUBLIC_STORE_NAME ||
    "Crazzycars.pk"
  );
}

function splitCustomerName(order) {
  const first = String(order?.customer?.firstName || "").trim();
  const last = String(order?.customer?.lastName || "").trim();
  if (first || last) return { first: first || "Customer", last };
  const full = String(order?.customer?.name || "").trim();
  const parts = full.split(/\s+/).filter(Boolean);
  return { first: parts[0] || "Customer", last: parts.slice(1).join(" ") };
}

function formatWhen(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-PK", { timeZone: "Asia/Karachi" });
}

function itemsHtml(order, formatMoney) {
  const rows = Array.isArray(order?.items) ? order.items : [];
  if (!rows.length) return `<p style="color:#6B7280;font-size:14px;">No items</p>`;
  const body = rows
    .map((item) => {
      const name = String(item.name || "Item");
      const qty = Number(item.quantity) || 1;
      const line = formatMoney((Number(item.unitPrice || item.price) || 0) * qty);
      const variation = item.variation
        ? `<div style="font-size:12px;color:#6B7280;margin-top:2px;">${item.variation}</div>`
        : "";
      const img = item.image
        ? `<img src="${item.image}" alt="" width="48" height="48" style="border-radius:4px;object-fit:cover;display:block;border:1px solid #E5E7EB;" />`
        : "";
      return `<tr>
        <td style="padding:10px 8px 10px 0;border-bottom:1px solid #E5E7EB;width:56px;vertical-align:top;">${img}</td>
        <td style="padding:10px 0;border-bottom:1px solid #E5E7EB;vertical-align:top;">
          <div style="font-size:14px;font-weight:600;color:#111;">${name}</div>
          ${variation}
          <div style="font-size:12px;color:#6B7280;margin-top:2px;">Qty: ${qty}</div>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #E5E7EB;text-align:right;vertical-align:top;font-size:14px;font-weight:700;color:#111;white-space:nowrap;">${line}</td>
      </tr>`;
    })
    .join("");
  return `<table style="width:100%;border-collapse:collapse;">${body}</table>`;
}

function companyAddress(settings) {
  const a = settings?.general?.address || {};
  return [a.street, a.city, a.country].map((x) => String(x || "").trim()).filter(Boolean).join(", ");
}

function customerPhone(order) {
  return String(
    order?.shippingAddress?.phone ||
      order?.customer?.phone ||
      order?.billingAddress?.phone ||
      ""
  ).trim();
}

export function buildOrderEmailVars(order, settings = {}, extra = {}, formatPrice = formatAdminPrice) {
  const name = splitCustomerName(order);
  const store = storeNameFrom(settings);
  const trackingNumber = String(order?.trackingNumber || order?.tracking?.number || "").trim();
  let trackingLink = String(order?.tracking?.url || order?.trackingUrl || "").trim();
  if (!trackingLink && trackingNumber) {
    trackingLink = storefrontTrackingUrl(trackingNumber);
  }
  const subtotal = Number(order?.pricing?.subtotal ?? order?.subtotal) || 0;
  const shipping = Number(order?.pricing?.shippingCost ?? order?.shippingCost) || 0;
  const total = Number(order?.pricing?.total ?? order?.total) || 0;
  const email = resolveCustomerEmail(order, extra.email);
  const phone = customerPhone(order);
  const totalFmt = formatPrice(total);
  return {
    customer_name: [name.first, name.last].filter(Boolean).join(" "),
    "customer.first_name": name.first,
    "customer.last_name": name.last,
    "customer.email": email,
    customer_firstname: name.first,
    customer_lastname: name.last,
    customer_email: email,
    customer_phone: phone,
    order_id: String(order?.orderNumber || order?._id || ""),
    order_datetime: formatWhen(order?.createdAt),
    order_status: String(order?.orderStatus || ""),
    payment_status: String(order?.paymentStatus || ""),
    order_items: itemsHtml(order, formatPrice),
    subtotal: formatPrice(subtotal),
    order_shipping: formatPrice(shipping),
    order_total: totalFmt,
    order_total_price: totalFmt,
    total: totalFmt,
    tracking_number: trackingNumber,
    tracking_link: trackingLink,
    courier: String(order?.tracking?.carrier || order?.courier || "Courier"),
    "company.name": store,
    "company.address": companyAddress(settings),
    store_name: store,
    reset_link: extra.reset_link || "",
    ...extra,
  };
}

function wrapLayout(store, inner, { preheader, eyebrow } = {}) {
  return wrapEmailLayout(inner, {
    storeName: store,
    preheader,
    eyebrow: eyebrow || "CrazzyCars.pk update",
  });
}

export async function loadEmailRuntimeSettings() {
  try {
    await dbConnect();
    const doc =
      (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).lean()) ||
      (await Settings.findOne({}).lean());
    return doc || {};
  } catch {
    return {};
  }
}

function alreadySent(order, historyType) {
  if (!historyType) return false;
  const history = Array.isArray(order?.emailHistory) ? order.emailHistory : [];
  return history.some(
    (row) => String(row?.type || "") === String(historyType) && String(row?.status || "sent") !== "failed"
  );
}

function rememberSent(order, historyType, subject, to) {
  if (!order || !historyType) return;
  if (!Array.isArray(order.emailHistory)) order.emailHistory = [];
  order.emailHistory.push({ type: historyType, subject, to, sentAt: new Date(), status: "sent" });
}

export function resolveTemplatedEmail(templateKey, order, settings, extra = {}) {
  const defaults = DEFAULT_EMAIL_TEMPLATES[templateKey] || { subject: "", body: "" };
  const tpl = settings?.emailTemplates?.[templateKey] || {};
  const vars = buildOrderEmailVars(order, settings, extra);
  const subject =
    applyTemplateVars(String(tpl.subject || "").trim() || defaults.subject, vars) ||
    `${vars.store_name}`;
  const rawBody = String(tpl.body || "").trim() || defaults.body;
  const html = wrapLayout(vars.store_name, applyTemplateVars(rawBody, vars), {
    preheader: subject,
    eyebrow:
      templateKey === "orderShipped"
        ? "Shipping update"
        : templateKey === "orderConfirmation"
          ? "Order confirmation"
          : templateKey === "passwordReset"
            ? "Account security"
            : "CrazzyCars.pk update",
  });
  return { subject, html, vars };
}

const HISTORY_BY_KEY = {
  orderConfirmation: "order_confirmation",
  orderPaymentReceived: "payment_received",
  orderShipped: "shipping_notification",
  orderDelivered: "order_delivered",
  orderCancelled: "order_cancelled",
  orderStatusUpdate: "order_status_update",
};

export async function sendTemplatedCustomerEmail(order, templateKey, settings, { force = false, extra } = {}) {
  const to = resolveCustomerEmail(order, extra?.email);
  if (!isSendableCustomerEmail(to)) {
    console.warn(
      `[email] skip ${templateKey} for ${order?.orderNumber || order?._id || "?"}: no real customer email`
    );
    return { success: false, skipped: true, error: "No customer email" };
  }
  // Status-update emails dedupe per status so webhook retries cannot re-spam (SHIP-002).
  const historyType =
    templateKey === "orderStatusUpdate"
      ? `order_status_update:${String(order?.orderStatus || "").trim() || "unknown"}`
      : HISTORY_BY_KEY[templateKey];
  if (!force && alreadySent(order, historyType)) {
    return { success: true, skipped: true, error: "Already sent" };
  }
  const runtime = settings && Object.keys(settings).length ? settings : await loadEmailRuntimeSettings();
  const { subject, html } = resolveTemplatedEmail(templateKey, order, runtime, {
    ...(extra || {}),
    email: to,
  });
  const sent = await sendEmail({ to, subject, html });
  if (sent?.success && order?._id && historyType) {
    await recordEmailSent(order._id, historyType, subject, to);
    rememberSent(order, historyType, subject, to);
    if (templateKey === "orderShipped") {
      try {
        const OrderMod = (await import("@/lib/models/Order.model")).default;
        await OrderMod.updateOne(
          { _id: order._id },
          { $set: { "tracking.notifiedAt": new Date() } }
        );
        if (order.tracking) order.tracking.notifiedAt = new Date();
      } catch (e) {
        console.warn("[email] notifiedAt update failed:", e?.message || e);
      }
    }
  } else if (!sent?.success) {
    console.error(
      `[email] ${templateKey} failed for ${order?.orderNumber || order?._id}:`,
      sent?.error || "unknown"
    );
  }
  return { ...sent, templateKey, to, subject };
}

/** Summarize lifecycle send results for API/UI. */
export function summarizeLifecycleEmailResults(results = []) {
  const list = Array.isArray(results) ? results : [];
  const shipped = list.find((r) => r?.templateKey === "orderShipped");
  if (!shipped) {
    return {
      trackingEmail: "none",
      trackingEmailOk: false,
      trackingEmailError: "",
      results: list,
    };
  }
  if (shipped.success && !shipped.skipped) {
    return {
      trackingEmail: "sent",
      trackingEmailOk: true,
      trackingEmailError: "",
      results: list,
    };
  }
  if (shipped.skipped) {
    return {
      trackingEmail: shipped.error === "Already sent" ? "already_sent" : "skipped",
      trackingEmailOk: true,
      trackingEmailError: shipped.error || "skipped",
      results: list,
    };
  }
  return {
    trackingEmail: "failed",
    trackingEmailOk: false,
    trackingEmailError: shipped.error || "Failed to send tracking email",
    results: list,
  };
}

export async function dispatchOrderLifecycleEmails(order, change = {}, options = {}) {
  if (!order) return [];
  const settings = options.settings || (await loadEmailRuntimeSettings());
  const jobs =
    options.jobs ||
    planOrderLifecycleEmails({
      prevStatus: change.prevStatus ?? change.previousStatus,
      nextStatus: change.nextStatus ?? order.orderStatus,
      prevPayment: change.prevPayment,
      nextPayment: change.nextPayment ?? order.paymentStatus,
      prevTracking: change.prevTracking,
      nextTracking:
        change.nextTracking ?? String(order.trackingNumber || order.tracking?.number || ""),
      paymentMethod: order.paymentMethod,
      notifications: settings.notifications,
      sendTrackingToCustomer: settings.courier?.sendTrackingToCustomer,
    });
  const out = [];
  for (const key of jobs) {
    try {
      out.push(await sendTemplatedCustomerEmail(order, key, settings, options));
    } catch (err) {
      console.error(`[email] ${key} failed:`, err?.message || err);
      out.push({ success: false, error: err?.message || String(err), templateKey: key });
    }
  }
  return out;
}

export async function sendCustomerWelcomeEmail({ firstName, lastName, email, name } = {}) {
  const settings = await loadEmailRuntimeSettings();
  if (settings?.notifications?.emailOnCustomerWelcome === false) {
    return { success: true, skipped: true };
  }
  return sendTemplatedCustomerEmail(
    { customer: { firstName, lastName, name, email } },
    "customerWelcome",
    settings,
    { extra: { email } }
  );
}

export async function sendPasswordResetEmail({ firstName, lastName, name, email, reset_link } = {}) {
  const settings = await loadEmailRuntimeSettings();
  return sendTemplatedCustomerEmail(
    { customer: { firstName, lastName, name, email } },
    "passwordReset",
    settings,
    { force: true, extra: { email, reset_link } }
  );
}
