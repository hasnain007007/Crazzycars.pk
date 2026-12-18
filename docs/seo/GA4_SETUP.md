# Google Analytics 4: what the site sends, and what to switch on

GA4 property: `G-T3DNF7S7CQ` (set in Admin → Settings → SEO).

## Events the website sends

| Event | When | Where in code |
|---|---|---|
| `page_view` | every page (GA4 default) | AnalyticsScripts.jsx |
| `view_item` | product page opens | ProductDetailMedico.jsx |
| `add_to_cart` | Add to cart | ProductDetailMedico.jsx |
| `begin_checkout` | checkout page opens | CheckoutView.jsx |
| `purchase` | thank-you page, once per order, with order number, value in PKR, delivery charge and items | CheckoutSuccessView.jsx |
| `generate_lead` | a click on any WhatsApp link (`method: whatsapp`) or phone link (`method: phone`) | AnalyticsScripts.jsx |
| `search` | a search box is submitted (`search_term`) | AnalyticsScripts.jsx |

No names, phone numbers, emails or addresses are sent.

Fixed on 19 Dec 2026: GA4 loads late on purpose (so pages stay fast). Before the fix, a `purchase` fired before GA4 had loaded was dropped. Events now wait up to 20 seconds for GA4 and are then sent.

## Owner steps in GA4 (10 minutes)

1. GA4 → Admin → Events: mark **purchase** and **generate_lead** as *key events*.
2. GA4 → Admin → Product links → **Search Console**: link the crazzycars.pk property, so search queries show in GA4.
3. GA4 → Admin → Data retention: set to **14 months**.
4. GA4 → Admin → Data filters: add your own IP as "Internal traffic" so your visits are not counted.

## Not done (needs you)

- **Measurement Protocol secret** (to also send purchases from the server when a buyer's browser blocks GA4): GA4 → Admin → Data streams → web → Measurement Protocol API secrets → Create. It is a secret, so it goes in the server environment by whoever manages hosting. Do not paste it into chat.
- Cash-on-delivery orders that are later cancelled or returned stay counted as purchases in GA4. The admin Orders page is the true sales record.
