# 01 — System Architecture

**Status:** DISCOVERED (evidence-based)  
**Date:** 2026-12-08  
**Tenant serving live traffic:** CrazzyCars.pk on VPS via Coolify-managed Docker

## Applications (boundaries)

| App | Path | Runtime | Live host |
|-----|------|---------|-----------|
| Storefront | `storecraft-store/` | Next.js **16.3.8**, React **19.2.4**, Node 20 | `https://crazzycars.pk` |
| Admin | `storecraft-admin/` | Next.js **16.3.8**, React **19.2.4** | `https://admin.crazzycars.pk` |
| Coolify control | `/data/coolify` on VPS | Coolify + Traefik | `https://panel.crazzycars.pk` (host :8000 bound localhost) |

Not live product for crazzycars.pk (present in repo but not the serving apps): `CCSMS-mobile-api/`, `cc-expo-scaffold/`, `see-it-on-your-car/`, `postex-shopify-middleware/` (historical).

## Core dependencies (store)

- **mongoose** ^9.7.2
- **jose** / **jsonwebtoken** / **bcryptjs** — auth
- **resend** — transactional email
- **sanitize-html** — HTML sanitization
- **qrcode** — QR utilities

Admin adds TipTap, DnD kit, TinyMCE React for CMS/editing.

## Data

- MongoDB container: `sialkot-mongo`
- Database name: `crazzycars_motorsports` (from store container env; credentials not recorded here)
- Shared collections used by both store + admin models (Product, Order, Customer, Settings, CarCatalog, etc.)

### Approximate collection sizes (READ-ONLY, 2026-12-08)

| Collection | Est. count |
|------------|------------|
| products | 864 |
| orders | 766 |
| customers | 472 |
| categories | 84 |
| carcatalogs | 17 |
| vehicles | 101 |
| users (admin) | 5 |
| reviews | 1175 |
| cartsessions | 480 |
| blogposts | 42 |
| activitylogs | 5465 |

## Request / data flows

```
Browser → Cloudflare/TLS → Traefik (coolify-proxy) → crazzycars-store|admin
                                              ↘ Mongo sialkot-mongo
Admin webhooks (PostEx/RunCourier) → admin API → Orders
Checkout POST /api/checkout → Order create → email/WhatsApp links (Resend / wa.me)
Media → local `/media` (and related CDN/path helpers in lib/mediaStorage)
```

## Auth model

- **Admin:** JWT cookie `admin_token`, type-gated; `proxy.js` protects pages; APIs use `getRequestUser` + capabilities
- **Customer:** JWT cookie `customer_token` (legacy `store_token`); account routes middleware-gated
- **Order Hub internal:** Bearer pull/write tokens
- **Webhooks:** shared secrets (header-based)

## Deploy / rollback (observed)

- Git branch `vps-test` → GitHub `origin`
- VPS script `/data/crazzycars/scripts/deploy-vps-test.sh` builds Docker images for admin then store
- Coolify webhook often idle; manual script used historically
- **This audit does not authorize production deploy without owner approval**

## Important files

- Store middleware: `storecraft-store/middleware.js`
- Store next config redirects: `storecraft-store/next.config.mjs`
- Admin route guard: `storecraft-admin/proxy.js`
- Dockerfiles: `storecraft-store/Dockerfile`, `storecraft-admin/Dockerfile`
