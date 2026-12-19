"use client";

import { useStoreSettings } from "@/context/StoreSettingsContext";
import { addPageToWhatsappLink } from "@/lib/whatsappPageMessage";

/** A WhatsApp link for server-rendered pages: the message names the page the customer is on. */
export default function WhatsappPageLink(props) {
  const message = useStoreSettings()?.whatsapp?.message;
  const addPage = (e) => addPageToWhatsappLink(e, message);
  return <a target="_blank" rel="noopener noreferrer" {...props} onPointerDown={addPage} onClick={addPage} />;
}
