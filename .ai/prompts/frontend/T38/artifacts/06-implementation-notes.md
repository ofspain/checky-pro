<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T38 · Phase 6 — Implementation Notes

## 1 · Files

- **`frontend/e2e/support/signIn.ts`:** T134's `Account`, `ORIGIN`, `CALLBACK`, `KEYS`, `totp`, `freshCode`, `base64url`,
  `claims`, `Trip` and `signIn`, moved verbatim with `export` added.
- **`frontend/e2e/oidcRoundTripEndToEnd.e2e.ts`:** imports them; no case changed.
- **`frontend/e2e/run.sh`:** one more USER without MFA, `signOut`.
- **`frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts`, 4 cases:**
  - **AC1, AC2, AC5:**
    - sign in;
    - "Sign out", to `/app/signed-out`;
    - its "Sign in" link, then the sign-in button;
    - the browser must stop at `/login` with the password field, with no `/app/callback` on the way;
    - the end-session request had this session's `id_token_hint` and the allowlisted return;
    - signing in again lands home, the code coming only after `POST /login`.
  - **AC3, the CONTROL:** without sign-out, a page load and the sign-in button resume silently, through `/app/callback`
    with no `/login`.
  - **AC4:** a valid PKCE authorize through the page's own cookie jar, not following the redirect. Signed in, it is
    answered with a code (CONTROL). After sign-out, with `JSESSIONID` still held, it is answered with `/login`.
  - **AC6:** the record.
- **No production file changed.** T38's behaviour was already built by T36 (00 §2).

## 2 · Checks

`pnpm e2e` **19/19**: T134 5, T135 5, T136 5, T38 4. T134 passed after the move.
