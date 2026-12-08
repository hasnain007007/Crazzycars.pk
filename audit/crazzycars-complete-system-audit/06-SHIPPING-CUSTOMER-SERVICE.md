# 06 — Shipping & Customer Service

**Status:** DISCOVERED

## Couriers (admin integrations present)

- **PostEx** — create shipment, labels, track-bulk, webhook `X-Webhook-Secret`
- **RunCourier** — create shipment, carriers, track, webhook + Order Hub paths
- Historical Leopards via RunCourier vendor mapping (ops history in seo-reports; verify live settings in admin only)

## Webhooks

- Auth required on POST
- Logs: `PostexWebhookLog`, `RunCourierWebhookLog`
- GET discovery disabled for PostEx (405) after security harden

## Customer service channels

- WhatsApp (`wa.me` links, order wa-action signed tokens)
- Resend email lifecycle (`orderEmailPlan.js`)
- Contact API `/api/contact`
- Track order `/track-order`
- Abandoned cart WhatsApp bulk tools (admin-auth)

## Testing rule

Never send real WhatsApp/email during audit automation.

## Recommended support workflow (proposal)

1. New order → confirm COD advance if required
2. Book courier when payment/COD rules satisfied
3. Sync tracking to customer WhatsApp/email
4. Delivery / return / settlement in finance module
