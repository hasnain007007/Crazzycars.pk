"use client";

import "./globals.css";
import { StoreErrorFallback } from "@/components/store/StoreErrorFallback";

export default function GlobalError({ error, reset, retry }) {
  return (
    <html lang="en">
      <body className="min-h-full bg-white text-zinc-900 antialiased">
        <StoreErrorFallback error={error} reset={retry || reset} />
      </body>
    </html>
  );
}
