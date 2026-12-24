<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T38 · Phase 4 — Frozen Brief

**Frozen on the default:** OQ-T38-1 → **(a)**, built now; the "Blocked on Q15" tag concerns other devices and is recorded as
not applying, with `spec/` unedited. OQ-T38-2 → **(a)**, `e2e/support/signIn.ts`.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1, 2.2, 2.4, 2.5, 2.7, 2.8, 2.9 | **agreed** |
| 2.3 step 4, "click Sign in on `/app/signed-out`" | **amended.** That screen offers a **link**, "Sign in", to `/app/sign-in` (`SignedOutScreen.tsx:49`). The link is followed, then that screen's button is pressed, as a person would |
| 2.6 a direct `/oauth2/authorize` with `client_id, redirect_uri, response_type, scope, state, nonce` | **amended: as written it fails for the wrong reason.** `checky-spa` has `requireProofKey(true)` (`RegisteredClientSeeder.java:60`), so a request without `code_challenge` is refused as malformed whatever the session. AC4 sends a **valid PKCE request** through the page's own cookie jar (`page.request`), with `maxRedirects: 0`. Answered with `302` to `/login`, against the CONTROL's `302` to `/app/callback?code=…` |
| 2.10 four cases | **accepted, five.** AC4 is its own case with its own CONTROL (D3) |
| `support/signIn.ts` collected as a test? | no: `playwright.config.ts:8` matches `**/*.e2e.ts` only |

## 2 · Decisions

- **D1** `e2e/support/signIn.ts` holds T134's `Account`, `ORIGIN`, `CALLBACK`, `KEYS`, `totp`, `freshCode`,
  `base64url`, `claims` and `signIn`, moved verbatim. T134's file only imports them.
- **D2** `e2e/signOutThenSignInRequiresCredentials.e2e.ts`:
  - AC1, AC2, AC5: sign out and in again;
  - AC3: the CONTROL, a second sign-in without signing out;
  - AC4: the server's answer to PKCE authorize after sign-out, and without it;
  - AC6: the record.
- **D3** AC4's request is built the way the SPA builds one: S256 over a random verifier, the real `redirect_uri`, scope
  `openid`.
- **D4** Hand check, in the main checkout and restored: the sign-out button skips `/connect/logout`. AC1, AC2 and AC4 must
  fail.
