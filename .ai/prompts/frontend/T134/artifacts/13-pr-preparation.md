<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T134 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T134): the OIDC round trip passes end to end in a real browser against the real auth service (L1, L3)
```

## Commit message

```
Release gate, run with `pnpm e2e` against the local stack and kept out of
`pnpm test`. Playwright 1.66.1 in its pinned image signs in a plain account
and a MERCHANT with TOTP through the hosted login page, and checks PKCE, state
and nonce on the wire and that no token survives outside memory. Needed an
auth change first: its login page had no field for the MFA code, so no
MERCHANT or ADMIN could sign in from a browser (T27 OQ1, owner 2026-12-22).
```

## Files

- **auth:** `authn/LoginPageFilter.java`, `authn/LoginPageFilterConfig.java`, `token/SecurityChainsConfig.java` (one line);
  tests `LoginPageFilterTest` (6) and three cases in `SasLoginIntegrationTest`.
- **frontend:** `e2e/oidcRoundTripEndToEnd.e2e.ts` (5), `e2e/run.sh`, `playwright.config.ts`, `package.json`
  (`@playwright/test` 1.66.1, `e2e` script), `pnpm-lock.yaml`.
- **infra:** `infra/local/bin/dev-account` (`--no-mfa`, `lastTotpWindow`). **repo:** `.gitignore` (Playwright output).

## Verification

| | |
|---|---|
| `pnpm e2e` | **5/5** (Phases 6, 9, 10, 12) |
| Hand checks failing as they should | 5 |
| Auth suite | **801/801** |
| Frontend suite | **4041/4041**; `tsc` 0; `oxlint` 0 |
