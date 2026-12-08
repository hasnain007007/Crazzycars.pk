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

- Remove `/cart`→`/shop` redirect
- Fitment enum expansion
- (Already live) admin API harden `5bdb5be`

## Forbidden

- Destructive migrations
- Unrelated VPS service restarts
- Deploying other merchants’ apps
