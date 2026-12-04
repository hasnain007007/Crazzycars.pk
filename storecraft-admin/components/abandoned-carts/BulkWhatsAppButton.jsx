"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

/**
 * "Send WhatsApp to all" — one click messages every eligible abandoned cart through the
 * WhatsApp Business Platform (Cloud API). Until the API keys are added on the server, the
 * button opens a setup guide with the exact template to submit to Meta.
 */
export const CART_TEMPLATE_BODY =
  "Assalam o Alaikum {{1}}! You left {{2}} in your CrazzyCars.pk cart (Rs {{3}}). Tap below to complete your order — or just reply here if you need help with fitment or payment.";
export const CART_TEMPLATE_FOOTER = "Reply STOP to stop these messages";
export const CART_TEMPLATE_BUTTON_URL = "https://crazzycars.pk/checkout?recover={{1}}";

function CopyLine({ label, value }) {
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(value).then(
              () => toast.success("Copied"),
              () => toast.error("Copy failed")
            );
          }}
          className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-300"
        >
          Copy
        </button>
      </div>
      <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}

export function BulkWhatsAppButton({ onSent }) {
  const [info, setInfo] = useState(null); // { configured, eligible, template, limit }
  const [busy, setBusy] = useState(false);
  const [showSetup, setShowSetup] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/abandoned-carts/bulk-whatsapp", { credentials: "include" });
      const json = await res.json();
      if (json.success) setInfo(json);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function sendAll() {
    if (!info?.configured) {
      setShowSetup(true);
      return;
    }
    const n = Math.min(info.eligible || 0, info.limit || 50);
    if (!n) {
      toast("No carts to message right now — everyone with a phone has been contacted.");
      return;
    }
    const ok = window.confirm(
      `Send the WhatsApp cart reminder to ${n} customer${n === 1 ? "" : "s"} now?\n\n` +
        "Each message is charged by Meta (marketing rate). Customers already messaged are skipped."
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch("/api/abandoned-carts/bulk-whatsapp", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Sending failed", { duration: 8000 });
      } else {
        const failedN = (json.failed || []).length;
        toast.success(
          `Sent ${json.sent} WhatsApp message${json.sent === 1 ? "" : "s"}` +
            (failedN ? ` · ${failedN} failed` : "") +
            (json.remaining ? ` · ${json.remaining} more — click again` : ""),
          { duration: 7000 }
        );
      }
      await refresh();
      onSent?.();
    } catch {
      toast.error("Network error");
    } finally {
      setBusy(false);
    }
  }

  // Owner chose the free WhatsApp queue — hide the paid-API button unless keys are configured.
  if (!info?.configured) return null;

  const eligible = info?.eligible ?? 0;
  const label = !info
    ? "WhatsApp all"
    : info.configured
      ? `Send WhatsApp to all (${Math.min(eligible, info.limit || 50)})`
      : "Send WhatsApp to all — set up";

  return (
    <>
      <button
        type="button"
        onClick={sendAll}
        disabled={busy}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1fbe5b] disabled:opacity-60"
        title="Message every eligible abandoned cart through the WhatsApp Business API"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" />
        </svg>
        {busy ? "Sending…" : label}
      </button>

      {showSetup ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          onClick={() => setShowSetup(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Set up WhatsApp sending"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Turn on one-button WhatsApp</h2>
              <button
                type="button"
                onClick={() => setShowSetup(false)}
                className="rounded border border-slate-200 px-2 py-0.5 text-xs dark:border-slate-600"
              >
                Close
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Uses Meta’s official WhatsApp Business API. You can keep using the WhatsApp Business app on the same
              number (“coexistence”). Meta charges a small fee per delivered message.
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700 dark:text-slate-200">
              <li>
                In <b>Meta Business Suite → WhatsApp Manager</b>, connect your WhatsApp Business number (choose the
                option to use your existing WhatsApp Business app number).
              </li>
              <li>
                Create a <b>message template</b>: name <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{info?.template || "cart_reminder"}</code>,
                category <b>Marketing</b>, language <b>English</b>, with this text:
                <CopyLine label="Body" value={CART_TEMPLATE_BODY} />
                <CopyLine label="Footer" value={CART_TEMPLATE_FOOTER} />
                <CopyLine label="Button — Visit website, dynamic URL (text: Complete my order)" value={CART_TEMPLATE_BUTTON_URL} />
              </li>
              <li>
                In <b>Business settings → System users</b>, create a permanent access token with{" "}
                <b>whatsapp_business_messaging</b>, and copy the <b>Phone Number ID</b> from WhatsApp Manager → API setup.
              </li>
              <li>
                Add them to the admin server settings as <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">WHATSAPP_CLOUD_TOKEN</code> and{" "}
                <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">WHATSAPP_PHONE_NUMBER_ID</code>, then redeploy. This button turns green
                and shows how many customers it will message.
              </li>
            </ol>
            <p className="mt-3 text-[11px] text-slate-500">
              Never paste the access token in chat or WhatsApp — only into the server’s environment settings.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
