"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { whatsappWaMeDigits } from "@/lib/freeDelivery";
import { STORE_CONTACT } from "@/config/store-policy";
import { whatsappPageMessage } from "@/lib/whatsappPageMessage";

const ENV_WA = process.env.NEXT_PUBLIC_WHATSAPP?.replace(/[^0-9]/g, "") || "";

export default function WhatsAppButton() {
  const ctx = useStoreSettings();
  // On phones the bubble sat on the checkout fields; a WhatsApp link is under Place Order there.
  const hideOnPhone = usePathname() === "/checkout";
  const [config, setConfig] = useState(null);
  // At the top of the homepage and product pages the bubble covers buttons on phones; it comes in after a short scroll.
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const read = () => setAtTop(window.scrollY < 260);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);

  useEffect(() => {
    const apply = (wa) => {
      const raw = String(wa?.number || ENV_WA || STORE_CONTACT.phoneE164 || "").replace(
        /[^0-9]/g,
        ""
      );
      const num = whatsappWaMeDigits(raw || STORE_CONTACT.whatsapp);
      setConfig({
        enabled: wa?.enabled === true && !!num && wa?.showFloating !== false,
        number: num,
        message: wa?.message || "Hi, I need help with car accessories",
        position: wa?.position === "bottom-right" ? "bottom-right" : "bottom-left",
        buttonColor: wa?.buttonColor || "#25D366",
      });
    };
    if (ctx?.whatsapp) {
      apply(ctx.whatsapp);
      return;
    }
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => apply(data?.data?.whatsapp))
      .catch(() => {
        if (ENV_WA) {
          apply({ enabled: true, number: ENV_WA, showFloating: true, message: "Hi, I need help with car accessories" });
        } else {
          setConfig({ enabled: false });
        }
      });
  }, [ctx?.whatsapp]);

  if (!config?.enabled || !config.number) return null;

  const linkFor = (text) => `https://wa.me/${config.number}?text=${encodeURIComponent(text)}`;
  const href = linkFor(config.message);
  // Read the page at the moment of the press, so it is right after moving between pages too.
  const addPage = (e) => {
    e.currentTarget.href = linkFor(
      whatsappPageMessage({
        message: config.message,
        heading: document.querySelector("h1")?.textContent,
        title: document.title,
        url: window.location.href,
      })
    );
  };
  const isRight = config.position === "bottom-right";

  return (
    <a
      href={href}
      onPointerDown={addPage}
      onClick={addPage}
      target="_blank"
      rel="noopener noreferrer"
      className={`store-whatsapp-fab fixed z-[9000] flex h-11 w-11 items-center justify-center rounded-full text-white shadow-md transition hover:scale-105 md:bottom-6 md:h-12 md:w-12 ${
        isRight ? "store-whatsapp-fab--right md:right-6" : "store-whatsapp-fab--left md:left-6"
      }${hideOnPhone ? " max-md:hidden" : ""}${atTop ? " store-whatsapp-fab--top" : ""}`}
      style={{
        background: config.buttonColor,
        /* Sit above mobile tab bar AND primary CTAs (Buy Now / Add to Cart) */
        bottom: "calc(5.85rem + env(safe-area-inset-bottom, 0px))",
      }}
      aria-label="Chat with us on WhatsApp"
      title="Chat with us on WhatsApp"
    >
      <svg className="h-5 w-5 md:h-6 md:w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.881 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    </a>
  );
}
