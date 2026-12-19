"use client";

import { useEffect } from "react";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { addPageToWhatsappLink } from "@/lib/whatsappPageMessage";

/** Every WhatsApp link on the website, also in blog posts and page text: the message names the page the customer is on. */
export default function WhatsappPageLinks() {
  const message = useStoreSettings()?.whatsapp?.message;
  useEffect(() => {
    const onPress = (e) => {
      const link = e.target?.closest?.('a[href^="https://wa.me/"]');
      if (link) addPageToWhatsappLink(link, message);
    };
    // pointerdown as well, for a long press or "open in new tab", which never send a click.
    document.addEventListener("pointerdown", onPress, true);
    document.addEventListener("click", onPress, true);
    return () => {
      document.removeEventListener("pointerdown", onPress, true);
      document.removeEventListener("click", onPress, true);
    };
  }, [message]);
  return null;
}
