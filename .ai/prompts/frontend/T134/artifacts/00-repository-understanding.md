<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T134 · Phase 0 — Repository Understanding

Read from source, and **measured against the running local stack** (2026-12-22): auth, payment, crypto, notification, the
edge and the SPA container. Anvil is down (its state again failed to load after an unclean Docker quit); sign-in needs no chain.

## 1 · The task

`tasks.md:246`, the first release gate: "The full sign-in round trip passes end to end against a faithful identity provider.
Verifies `oidcRoundTripEndToEnd`. Cites L1." L1: authorization code with PKCE, no client secret, `state` and `nonce`
validated, exact-match redirect URIs, an allowlisted return target. L13 names Playwright. L2 puts the login UI on the server.

## 2 · What exists

- **The SPA side** (`src/auth/`): `SignInScreen` (a button starts it), `authorizeRequest`, `pkce`, `CallbackScreen`,
  `codeExchange`, `idTokenNonce`, `returnTarget`, `accessToken`. Each is tested in jsdom against captured responses.
- **The identity provider**: the real auth service (Spring Authorization Server) in `infra/local`, behind the edge at
  `http://localhost:5173`, the issuer and the SPA on one origin. Nothing in-repo stands in for it; it is the faithful one.
- **No browser test exists.** `@playwright/test` is not a dependency. `KIMI-LOCAL-STACK.md` §6 documents running Playwright
  in its Docker image on the edge's network.

## 3 · Measured: the round trip, in headless Chrome, as a person does it

The script clicks the sign-in button, types into the fields the hosted login page shows, and presses its button. It adds
nothing to the page.

| Account | Login page fields | Result |
|---|---|---|
| Registered and verified, **no MFA** | `username`, `password`, `_csrf` | **lands on `/app/home`**, heading "Home"; nothing in `localStorage` or `sessionStorage` afterwards |
| **MERCHANT, TOTP enrolled** (MERCHANT and ADMIN must have it) | the same three | **stays on `/login`**; auth records `login.failed`, as for a wrong password. The PKCE verifier, state and nonce are left in `sessionStorage` |

**There is nowhere to type the code.** Auth's `/login` is Spring's default form (`SecurityChainsConfig.java:99`, no
`loginPage`), while `TotpAuthenticationDetailsSource` expects `mfaCode` in the same POST. `bin/smoke` signs in only by
adding the field by hand.

**This is known and open.** T27 raised it as OQ1 on 2026-10-29 ("A real browser cannot complete an MFA sign-in today …
Needs a backend task or an accepted limitation against R9"); T29 repeated it. Nothing has closed it. It now decides T134.
