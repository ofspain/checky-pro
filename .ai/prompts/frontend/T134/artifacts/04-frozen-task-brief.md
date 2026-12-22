<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T134 · Phase 4 — Frozen Brief

**Owner decisions, asked and answered 2026-12-22** (not frozen by default):
- **OQ-T134-1 → (a) "Fix backend first".** Auth's login page gets an optional code field before T134 goes on. This closes
  T27's OQ1.
- **OQ-T134-2 → (a) "Playwright in Docker".** `@playwright/test` as a frontend dev dependency, its pinned image, `pnpm e2e`.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1, 2.2 | **agreed**, and now the owner's |
| 2.3 a gate checked by hand, not by the harness | **accepted** |
| 2.4 config; accounts per run; results gitignored | **accepted** |
| 2.5 AC1 | **accepted** |
| 2.6 L1 on the wire | **accepted**; the keys are `themistra.auth.state`, `.nonce`, `.code_verifier` (`authorizeRequest.ts:35`), not the names it guessed |
| 2.7 L3 after it | **amended.** "`localStorage.length === 0`" would fail on any later, harmless key; the check is that **no stored value, cookie the page can read, or URL holds a token**, and the four `themistra.auth.*` keys are gone. The SPA sets no cookie: `document.cookie` must be empty. Auth's session cookie is HttpOnly and not the SPA's |
| 2.8 return target | **corrected.** There is no `returnTo` parameter. A guarded route the visitor arrives at is remembered by `RedirectToSignIn` (`rememberReturnTarget`), and only an allowlisted, parameter-free path is kept. So: arrive at `/app/invoices` signed out, sign in, land on `/app/invoices`; arrive at `/app/invoices/<id>`, land on `/app/home` |
| 2.9 AC5, the MFA account | **accepted**, with the backend fix in place: no skip |
| 2.10 checks by hand | **accepted, trimmed**: a tampered state, a removed verifier, a token left in storage, and the page without its code field (the backend change reverted). "An expired code" is left out: it costs five minutes and tests auth, not the round trip |
| 2.11 out of `pnpm test` | **accepted** |

## 2 · Decisions

- **D1 the backend precondition** (auth-service): `LoginPageFilter` serves `GET /login` in place of Spring's generated page,
  with `username`, `password`, an optional `mfaCode`, and the CSRF token; one sentence after any failure (R21). Registered
  after the CSRF filter and kept out of the container's own filters. Nothing else in the chain changes.
- **D2** `frontend/e2e/oidcRoundTripEndToEnd.spec.ts`, `frontend/playwright.config.ts`, `pnpm e2e`, outside `pnpm test`.
- **D3** AC1-AC6 of 01, as amended above.
