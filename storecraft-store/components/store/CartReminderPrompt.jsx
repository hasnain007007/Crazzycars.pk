"use client";

/**
 * "Remind me about my cart" — asks to send one browser notification later if the shopper gets
 * busy. Shown in the cart drawer only when the phone/browser supports it, the shop has it
 * switched on, and the shopper hasn't already answered. The reminder itself is sent by
 * /api/cron/abandoned-carts and opens their cart at checkout.
 */
import { useEffect, useState } from "react";
import { getCartSessionId } from "@/lib/cartSyncClient";

const STORE_KEY = "cc_cart_reminders"; // "on" | "no:<timestamp>"
const ASK_AGAIN_AFTER_MS = 14 * 24 * 3600_000;

function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    window.isSecureContext
  );
}

function readChoice() {
  try {
    return localStorage.getItem(STORE_KEY) || "";
  } catch {
    return "";
  }
}

function saveChoice(v) {
  try {
    localStorage.setItem(STORE_KEY, v);
  } catch {
    /* private mode */
  }
}

function keyBytes(base64url) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function serverKey() {
  const res = await fetch("/api/cart/push");
  const json = await res.json().catch(() => ({}));
  return json?.enabled && json.publicKey ? json.publicKey : "";
}

/** Subscribe this browser and attach it to the current cart. Returns true when saved. */
async function subscribeAndSave(publicKey) {
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  const wanted = keyBytes(publicKey);
  if (sub) {
    // A subscription made with an older key can't be used: replace it.
    const current = sub.options?.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
    if (current && (current.length !== wanted.length || current.some((b, i) => b !== wanted[i]))) {
      await sub.unsubscribe();
      sub = null;
    }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
  const res = await fetch("/api/cart/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: getCartSessionId(), subscription: sub.toJSON() }),
  });
  return res.ok;
}

export function CartReminderPrompt({ hasItems, className = "" }) {
  // hidden | ask | busy | on
  const [state, setState] = useState("hidden");
  const [publicKey, setPublicKey] = useState("");

  useEffect(() => {
    if (!hasItems || !pushSupported()) return undefined;
    let cancelled = false;
    (async () => {
      const choice = readChoice();
      const perm = Notification.permission;
      if (perm === "denied") return;
      if (choice.startsWith("no:") && Date.now() - Number(choice.slice(3)) < ASK_AGAIN_AFTER_MS) return;
      const key = await serverKey().catch(() => "");
      if (cancelled || !key) return;
      setPublicKey(key);
      if (perm === "granted") {
        // Already allowed on this browser: just make sure this cart is linked, no prompt.
        await subscribeAndSave(key).catch(() => false);
        if (!cancelled) saveChoice("on");
        return;
      }
      if (!cancelled) setState("ask");
    })();
    return () => {
      cancelled = true;
    };
  }, [hasItems]);

  async function turnOn() {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        saveChoice(`no:${Date.now()}`);
        setState("hidden");
        return;
      }
      const ok = await subscribeAndSave(publicKey);
      saveChoice(ok ? "on" : `no:${Date.now()}`);
      setState(ok ? "on" : "hidden");
    } catch {
      setState("hidden");
    }
  }

  function noThanks() {
    saveChoice(`no:${Date.now()}`);
    setState("hidden");
  }

  if (state === "hidden" || !hasItems) return null;

  if (state === "on") {
    return (
      <p className={`${className || "m-0"} flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-[13px] font-medium text-emerald-900`} role="status">
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
          <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Done. We&apos;ll remind you on this phone if you get busy.
      </p>
    );
  }

  return (
    <div className={`${className} flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-3 py-1`}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="shrink-0 text-[#111111]">
        <path
          d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a1.94 1.94 0 0 0 3.4 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="m-0 min-w-0 flex-1 text-[13px] font-semibold leading-snug text-[#111111]" title="A reminder on this phone if you get busy.">
        Remind me about my cart
      </p>
      <button
        type="button"
        onClick={turnOn}
        disabled={state === "busy"}
        className="inline-flex h-9 shrink-0 items-center rounded-md bg-[#111111] px-3 text-[13px] font-semibold text-white disabled:opacity-60"
      >
        {state === "busy" ? "…" : "Turn on"}
      </button>
      <button
        type="button"
        onClick={noThanks}
        aria-label="No thanks"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#555] hover:bg-black/5"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
