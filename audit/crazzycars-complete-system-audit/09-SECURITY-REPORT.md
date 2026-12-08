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

## Customer isolation

Account orders must remain scoped to session customer — covered by existing account APIs; spot regression tests in `tests/mobile-order-access.test.mjs`.

## Password storage

Admin: bcrypt (cost 12). Customer auth uses store auth helpers.

Never expose tokens/PII in this report.
