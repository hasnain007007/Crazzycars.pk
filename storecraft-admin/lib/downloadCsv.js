"use client";

import toast from "react-hot-toast";

/** Fetch a CSV export from an admin API and save it with the server's file name. */
export async function downloadCsv(url, fallbackName = "export.csv") {
  const toastId = toast.loading("Preparing file…");
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.error || "Export failed");
    }
    const blob = await res.blob();
    const match = (res.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = match?.[1] || fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast.success("Downloaded", { id: toastId });
  } catch (e) {
    toast.error(e.message || "Export failed", { id: toastId });
  }
}
