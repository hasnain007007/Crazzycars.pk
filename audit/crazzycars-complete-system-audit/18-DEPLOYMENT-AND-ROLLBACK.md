# 18 — Deployment & Rollback

## Production target

- Store image/service: `crazzycars-store` → `crazzycars.pk`
- Admin: `crazzycars-admin` → `admin.crazzycars.pk`
- Branch: `vps-test`
- Script: `/data/crazzycars/scripts/deploy-vps-test.sh`

## Pre-release checklist

- [ ] Owner explicit approval
- [ ] Confirm artifact SHA
- [ ] DB compatibility (this release: schema enum widen only — backward compatible)
- [ ] Backup/snapshot awareness (Mongo backup ops as per existing VPS practice)
- [ ] Rollback: redeploy previous SHA via same script (`FORCE=1` if needed)

## This audit release contents (when approved)

- Remove `/cart`→`/shop` redirect (`9ebb36c`)
- Fitment enum expansion
- Web checkout idempotency + min-order enforce + option surcharge (`e97388a`)
- Redact courier API keys on admin settings GET (`511c1b2` / SEC-011)
- (Already live) admin API harden `5bdb5be`

**Audit rule:** push to `vps-test` is allowed; do not manually run `deploy-vps-test.sh` for these SHAs without owner approval. Coolify webhook may still auto-deploy — verify in panel after push.

## Forbidden

- Destructive migrations
- Unrelated VPS service restarts
- Deploying other merchants’ apps
