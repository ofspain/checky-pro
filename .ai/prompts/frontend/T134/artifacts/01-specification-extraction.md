<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T134 · Phase 1 — Specification Extraction

## Business Rules
- **R6, R7** (PKCE; return target). **R9**: MFA at sign-in.

## Locked Decisions
- **L1** public client with PKCE; **L2** login is SAS-hosted; **L3** tokens in memory only; **L13** Playwright.

## Acceptance Criteria (proposed)
1. **A browser round trip completes**: the sign-in button, the hosted login page, back to `/app/callback`, landing on
   `/app/home` signed in, against the real auth service.
2. **L1 holds on the wire**: the authorize request carries `code_challenge_method=S256`, a `state` and a `nonce`, and the
   exact registered `redirect_uri`; the token request carries the verifier and no client secret.
3. **L3 holds after it**: no token in `localStorage`, `sessionStorage`, cookies the SPA sets, or the URL; the PKCE items are gone.
4. **An allowlisted return target is honoured, an outside one falls back to home.**
5. **An MFA account signs in the same way**, typing its code where the page asks. Today this **fails** (00 §3).
6. The record.

## Open Questions
- **OQ-T134-1 (owner): the MFA sign-in.** (a) **A backend task first:** give auth's login page an optional MFA code field (a
  login template; the backend already reads `mfaCode`), then T134 covers both accounts. (b) T134 covers the no-MFA account
  only, and AC5 is recorded as a known failure against R9; no MERCHANT can sign in by browser until it is fixed. (c) Inject
  the field as `bin/smoke` does. Not faithful: it proves what a user cannot do. **(a) is proposed.**
- **OQ-T134-2 (owner): the browser tool.** (a) `@playwright/test` as a dev dependency, run in its pinned Docker image on the
  edge's network (`KIMI-LOCAL-STACK.md` §6), as `pnpm e2e`, outside `pnpm test`. (b) Headless Chrome over CDP, as 00 §3
  measured: no new dependency, but a hand-rolled driver. **(a) is proposed**: L13 names it.
