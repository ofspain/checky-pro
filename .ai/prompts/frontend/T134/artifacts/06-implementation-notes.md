<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T134 · Phase 6 — Implementation Notes

## 1 · The backend precondition (D1, commit 3433b409)

- `services/auth/.../authn/LoginPageFilter.java` serves `GET /login`: `username`, `password`, an optional `mfaCode` labelled
  "Authentication or recovery code", the CSRF token, and one sentence after any failure (R21). It replaces Spring's
  generated page; authorization, the POST, the handlers and the rate limit are unchanged.
- `LoginPageFilterConfig` keeps it out of the container's own filters (as `RateLimitFilterConfig`). Registered globally, it
  would answer before the CSRF filter, with no token on the page.
- Tests: `LoginPageFilterTest` (6), and three cases in `SasLoginIntegrationTest` (the page's fields; an enrolled MERCHANT
  signing in through only those fields, and refused with the code left empty; a plain account with it left empty).

## 2 · The gate (D2, D3, commit 730228a4 and this one)

- `frontend/e2e/oidcRoundTripEndToEnd.e2e.ts`, **5 cases**: AC1-AC3 one round trip, AC4 two, AC5 one, AC6 the record.
  `*.e2e.ts`, so vitest's default pattern never takes it.
- `frontend/playwright.config.ts`; `frontend/e2e/run.sh` behind `pnpm e2e`: it checks the stack is up, makes a plain USER and
  a MERCHANT with `dev-account`, and runs the pinned image in the edge container's network. Output is gitignored.
- `infra/local/bin/dev-account`: `--no-mfa` (USER only), and `lastTotpWindow`.

| Check | Result |
|---|---|
| `pnpm e2e` against the local stack | **5/5** |
| Auth suite | **801/801** |
| Frontend suite (two shards) | **4041/4041**; `tsc` 0; `oxlint` 0 |
