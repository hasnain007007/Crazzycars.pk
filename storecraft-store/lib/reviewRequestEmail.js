/** The "how was your order?" email (first request and the single reminder). */
import { EMAIL_BRAND, wrapEmailLayout } from "@/lib/emailLayout";
import { absoluteMediaUrl } from "@/lib/mobile/absoluteMediaUrl";

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function emailImage(src) {
  try {
    const url = absoluteMediaUrl(src);
    return /^https:\/\//.test(url || "") ? url : "";
  } catch {
    return "";
  }
}

export function buildReviewRequestEmail({ order, products, reviewUrl, stopUrl, step = "first" }) {
  const first = String(order?.customer?.firstName || order?.customer?.name || "").trim().split(/\s+/)[0];
  const hello = first && !/^(guest|customer)$/i.test(first) ? `Assalam o Alaikum ${esc(first)},` : "Assalam o Alaikum,";
  const list = products || [];
  const number = esc(order?.orderNumber || "");
  const intro =
    step === "reminder"
      ? `A quick reminder: we would still like to know how order <strong>${number}</strong> worked out. This is our last email about it.`
      : `Your order <strong>${number}</strong> was delivered a few days ago. How is it?`;

  const rows = list
    .slice(0, 4)
    .map((p) => {
      const img = emailImage(p.image);
      return `<tr>
  <td width="64" style="padding:8px 12px 8px 0;vertical-align:middle;">${
    img ? `<img src="${esc(img)}" alt="" width="56" height="56" style="display:block;border-radius:6px;object-fit:cover;border:1px solid ${EMAIL_BRAND.border};" />` : ""
  }</td>
  <td style="padding:8px 0;vertical-align:middle;font-size:14px;line-height:1.45;color:#111;">${esc(p.name)}</td>
</tr>`;
    })
    .join("");
  const more = list.length > 4 ? `<p style="margin:0 0 12px;font-size:13px;color:${EMAIL_BRAND.muted};">and ${list.length - 4} more</p>` : "";

  // Each star opens the same page for everyone, with that rating filled in (it can be changed there).
  const stars = [1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<td style="padding:0 5px;text-align:center;"><a href="${esc(`${reviewUrl}&r=${n}`)}" title="${n} out of 5" style="display:block;text-decoration:none;color:#C41E1E;font-size:34px;line-height:1;">&#9733;</a><span style="font-size:12px;color:${EMAIL_BRAND.muted};">${n}</span></td>`
    )
    .join("");

  const inner = `<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#111;">How was your order?</h1>
<p style="margin:0 0 6px;color:#374151;">${hello}</p>
<p style="margin:0 0 14px;color:#374151;">${intro}</p>
<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;margin:0 0 8px;">${rows}</table>${more}
<p style="margin:10px 0 10px;text-align:center;font-size:14px;color:#374151;">Tap a star to rate it. It takes under a minute.</p>
<table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto 20px;"><tr>${stars}</tr></table>
<p style="margin:0 0 20px;text-align:center;"><a href="${esc(reviewUrl)}" style="display:inline-block;padding:13px 26px;background:#111;color:#fff;text-decoration:none;font-weight:700;border-radius:6px;font-size:14px;">Write a review</a></p>
<p style="margin:0 0 8px;font-size:13px;color:${EMAIL_BRAND.muted};">Good or bad, please be honest. It helps other car owners choose the right part.</p>
<p style="margin:0 0 8px;font-size:13px;color:${EMAIL_BRAND.muted};">Something wrong with the order? <a href="${EMAIL_BRAND.whatsappUrl}" style="color:#111;font-weight:700;">Message us on WhatsApp</a> and we will sort it out.</p>
<p style="margin:14px 0 0;font-size:12px;color:${EMAIL_BRAND.muted};"><a href="${esc(stopUrl)}" style="color:${EMAIL_BRAND.muted};text-decoration:underline;">Don&rsquo;t ask me for reviews again</a></p>`;

  return {
    subject:
      step === "reminder"
        ? `Reminder: how was your order ${order?.orderNumber || ""}?`
        : `How was your order ${order?.orderNumber || ""}?`,
    html: wrapEmailLayout(inner, { eyebrow: "Your review", preheader: "Tap a star to rate it. It takes under a minute." }),
  };
}
