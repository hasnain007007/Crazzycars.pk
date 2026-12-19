/**
 * WhatsApp chat link with a ready message.
 * Not wa.me: its redirect turns every emoji into "�" before WhatsApp opens (checked 19 Dec 2026).
 * api.whatsapp.com/send is where wa.me leads anyway, and it passes the text on unchanged.
 * @param {string} digits country code + number, digits only (923001234567)
 */
export function whatsappSendUrl(digits, message = "") {
  const phone = String(digits || "").replace(/\D/g, "");
  return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message || "")}`;
}
