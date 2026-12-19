"use client";

import { useEffect, useState } from "react";
import { useDeferredThirdParty } from "@/lib/useDeferredThirdParty";
import CouponFromLink from "@/components/store/CouponFromLink";
import WhatsappPageLinks from "@/components/store/WhatsappPageLinks";

/**
 * SSR null, then mount interaction-only widgets after idle/gesture.
 * Dynamic-import after arm so CartDrawer / WhatsApp stay out of the first JS graph.
 * Avoid next/dynamic `{ ssr: false }`, which emits BAILOUT_TO_CLIENT_SIDE_RENDERING.
 */
function AfterIdle({ children, delayMs = 4000 }) {
  const ready = useDeferredThirdParty(delayMs);
  if (!ready) return null;
  return children;
}

function LazyCartAndWhatsApp() {
  const [nodes, setNodes] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      import("@/components/store/CartDrawer"),
      import("@/components/store/WhatsAppButton"),
    ]).then(([cartMod, waMod]) => {
      if (cancelled) return;
      const CartDrawer = cartMod.CartDrawer;
      const WhatsAppButton = waMod.default;
      setNodes(
        <>
          <CartDrawer />
          <WhatsAppButton />
        </>
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return nodes;
}

function LazyLivePresence() {
  const [Beacon, setBeacon] = useState(null);
  useEffect(() => {
    let cancelled = false;
    import("@/components/store/LivePresenceBeacon").then((mod) => {
      if (!cancelled) setBeacon(() => mod.LivePresenceBeacon);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!Beacon) return null;
  return <Beacon />;
}

export function LivePresenceClient() {
  return (
    <AfterIdle delayMs={6000}>
      <LazyLivePresence />
    </AfterIdle>
  );
}

export function ClientOnlyWidgets() {
  return (
    <>
      {/* Tiny and runs straight away, so a shared ?coupon= link is caught before they browse on. */}
      <CouponFromLink />
      <WhatsappPageLinks />
      <AfterIdle delayMs={4000}>
        <LazyCartAndWhatsApp />
      </AfterIdle>
    </>
  );
}
