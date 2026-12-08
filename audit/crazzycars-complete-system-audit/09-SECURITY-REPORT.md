# 09 — Security Report

**Status:** DEFENSIVE REVIEW + LIVE PROBES

## Risk register

| ID | Sev | Finding | Status |
|----|-----|---------|--------|
| SEC-001 | High | Admin UI/API open without auth | Mitigated — login gate + API 401 (verified) |
| SEC-002 | Medium | `/api/abandoned-carts/count` soft-200 | FIXED `5bdb5be` |
| SEC-003 | Low | PostEx GET advertised secret header names | FIXED `5bdb5be` |
| SEC-004 | High | Coolify on public :8000 | FIXED — bind 127.0.0.1; use panel HTTPS |
| SEC-005 | Medium | Mongo auth required (good); URI must stay secret | OK |
| SEC-006 | Low | `/api/health` public | Informational (uptime) |
| SEC-007 | Medium | Store `/api/settings` public read | Expected for storefront chrome |
| SEC-008 | Low | `/api/test-email` disabled in production | OK |
| SEC-009 | Medium | Webhook/IDOR vigilance on signed wa-action tokens | Design uses HMAC; keep secrets rotated by owner |
| SEC-010 | Info | npm audit shows dependency advisories in lockfiles | Track; no blind force upgrades |
| SEC-011 | High | Admin `GET /api/settings` returned plaintext PostEx / Run Courier API keys to any logged-in role | FIXED IN CODE — redact + omit-blank PUT |
| SEC-012 | Medium | `WA_ACTION_SECRET` falls back to `JWT_SECRET` | DOCUMENTED — set dedicated env |
| SEC-013 | Medium | Order Hub write token mints staff cookie | DOCUMENTED — ops hygiene |
| SEC-014 | Low | Some courier track APIs login-only | DOCUMENTED |

## SEC-011 detail

- **Evidence:** Authenticated GET `/api/settings` serialized `courier.postexApiKey` and `courier.runCourierApiKey` in full; Meta CAPI was already masked.
- **Root cause:** `redactSettingsSecrets` covered payment leftovers + CAPI only; courier secrets omitted.
- **Fix:** Mask courier keys on GET (`postexApiKeyConfigured` / masked hint); `omitBlankCourierSecrets` on PUT so blank UI fields do not wipe stored keys; Settings / PostEx / RunCourier UIs show “leave blank to keep”.
- **Files:** `storecraft-admin/lib/redactSettingsSecrets.js`, `app/api/settings/route.js`, Settings/Postex/RunCourier components
- **Tests:** `storecraft-admin/tests/redactSettingsSecrets.test.mjs`
- **Status:** FIXED IN CODE · **DEPLOYED: NO** (owner approval)

## Customer isolation

Account orders must remain scoped to session customer — covered by existing account APIs; spot regression tests in `tests/mobile-order-access.test.mjs`.

## Password storage

Admin: bcrypt (cost 12). Customer auth uses store auth helpers.

Never expose tokens/PII in this report.
