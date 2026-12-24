<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T38 · Phase 0 — Repository Understanding

## 1 · Why T38 is being built now

`tasks.md:66` marks T38 "Blocked on Q15", and T35's artifacts passed it over on that ground. On 2026-12-24 the owner asked
for it once every other buildable task had closed. **The tag does not fit the task.**

| | Covers |
|---|---|
| **T38** | sign-out **in this browser**, then sign-in: the hosted page must ask for the password again |
| **Q15 / D-032** (`package.md:421`, `auth-decisions.md:386`) | revoke-all and password reset ending the SAS sessions of **other** devices. Decided, not built: needs Spring Session |

The same-browser half is built:
- T36 (72022452) ends the SAS session through `/connect/logout`;
- T37 lands the browser on `/app/signed-out`;
- auth's end-session read-back bug was fixed on 2026-10-21.

## 2 · Measured live, 2026-12-24

A throwaway Playwright probe ran against the local stack and was deleted after: a plain USER, signing in as a person
does.

| Step | Observed |
|---|---|
| Sign in | `/oauth2/authorize` → `/login` → `POST /login` → `/app/callback` → `/app/home`. Cookie: `JSESSIONID` (HttpOnly) |
| "Sign out" | `/connect/logout?id_token_hint=…&post_logout_redirect_uri=…/app/signed-out` → `/app/signed-out`. A `JSESSIONID` is still present |
| "Sign in" again | `/oauth2/authorize` → **`/login`, with the password field**: no silent resume |

**T38 holds today.** What the gate must prove:
- the measured behaviour is caused by the sign-out, and not by something else (a CONTROL: without the sign-out, a second
  sign-in resumes silently);
- the surviving `JSESSIONID` carries no authentication.

## 3 · What exists

| Item | Detail |
|---|---|
| Unit suite | `signOutClearsMemoryAndEndsSasSession` (T35/T36) covers the SPA's half, with fetch and navigation stubbed. No case touches the real SAS session |
| Browser harness | T134's `e2e/oidcRoundTripEndToEnd.e2e.ts`: its `signIn` helper; `pnpm e2e`; the accounts from `run.sh` |
| Named suite | `signOutThenSignInRequiresCredentials` does not exist |
