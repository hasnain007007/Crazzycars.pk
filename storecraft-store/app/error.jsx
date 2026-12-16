"use client";

import { StoreErrorFallback } from "@/components/store/StoreErrorFallback";

export default function Error({ error, reset, retry }) {
  return <StoreErrorFallback error={error} reset={retry || reset} />;
}
