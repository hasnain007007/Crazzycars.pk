# 13 — Quality Assurance

## Existing automated tests (sample)

Repo `tests/` includes checkout characterization, COD eligibility, shipping advance, fitment generation/year overlap, SEO indexing/redirects, abandoned cart, media storage, mobile JWT/order access, Meta CAPI, etc.

Admin: `test:cod-advance`, social tests, blog status preserve script.

## This audit

| Check | Result |
|-------|--------|
| Live route probe matrix | Done |
| Admin unauth API sweep (160) | Done earlier; 3 notables addressed |
| Read-only DB aggregates | Done |
| Cart redirect regression test | Added (see Implementation Log) |
| Full jest/playwright suite | Not fully re-run end-to-end this session — document as PENDING for CI |

## Pre-existing failures

Document separately when `npm test` surfaces historical flakes — do not suppress.
