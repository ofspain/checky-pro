<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T134 · Phase 7 — Self Review

A gate against the running stack: the vitest harness cannot run it (04 §1, 2.3). Each check below was made by hand.

## 1 · The backend change

| Check | Result |
|---|---|
| The filter left unregistered (worktree) | `SasLoginIntegrationTest` 19 run, **exactly the 3 new cases fail** |
| The live page after the rebuild | `username`, `password`, `mfaCode`, `_csrf` |

## 2 · The gate: each check must fail when it should

| Planted | How | Result |
|---|---|---|
| A tampered `state` | storage changed on the login page, in a copy of the case | **fails**: the SPA refuses at the callback, and no token request is sent |
| A removed verifier | the same, removing `code_verifier` | **fails**, the same way |
| A token left in storage | `retainAccessToken` also writes `sessionStorage`, then reverted | **fails** at "a token sits in storage" |
| No code field on the page | the state before D1, measured in 00 §3 | the MERCHANT stays on `/login` |
| An edited record | `tasks.md` changed, then restored | **AC6 fails** |

After each, the file was restored and `pnpm e2e` run again: **5/5**.

## 3 · For the reviewer

- **AC4 differs from Kimi's 2.8 on purpose**: there is no `returnTo` parameter; the target is the route the visitor arrived
  at (04 §1).
- **AC3 checks values, not key counts**: no stored value, readable cookie or URL holds the access or ID token.
- **The MERCHANT case takes about 14 s**: it waits for a TOTP window after the one `dev-account` used, since a code is single-use.
- **Not covered:** a recovery code typed at the page (the backend's integration tests cover the field); renewal (T33's).
- **Left running:** the local stack, with auth rebuilt. Anvil is down; this gate does not need it.
