"use client";

import { useEffect, useState } from "react";

const POLL_MS = 15_000;

/* One poll shared by everything on the page that shows live visitors. */
const listeners = new Set();
let latest = null;
let timer = null;

async function load() {
  try {
    const res = await fetch("/api/presence", { credentials: "include", cache: "no-store" });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.error || "Failed");
    latest = { ...json.data, error: "" };
  } catch (e) {
    latest = { ...(latest || { liveUsers: 0, visitors: [], places: [], topPaths: [] }), error: String(e.message || e) };
  }
  listeners.forEach((fn) => fn(latest));
}

/** Live visitors from /api/presence, refreshed every 15 seconds while something is listening. */
export function useLivePresence() {
  const [data, setData] = useState(latest);
  useEffect(() => {
    listeners.add(setData);
    if (listeners.size === 1) {
      load();
      timer = setInterval(load, POLL_MS);
    }
    return () => {
      listeners.delete(setData);
      if (!listeners.size && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, []);
  return data;
}
