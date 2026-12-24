<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T38 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T38 — `signOutThenSignInRequiresCredentials` (`tasks.md:66`; R19) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/06-implementation-notes.md`, `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (whole frontend unit suite) | **4093 / 4093 passed**, 116 files |
| Self-reported `pnpm e2e` (T134 + T135 + T136 + T38) | **19 / 19 passed** |
| `pnpm e2e` in this review | **not run**: local stack was not available at `localhost:5173` |

## 2 · What the implementation does

T38 verifies that after sign-out in the same browser, signing in again stops at the hosted `/login` password step rather than silently resuming the SAS session. The SPA behavior was already built by T35–T37; T38 adds a browser-level gate against the running stack.

### Production changes

- **None.** T38's behavior was already implemented by T36 (`endSession.ts` calling `/connect/logout`) and T37 (`SignedOutScreen`).

### Test / infrastructure changes

- **New shared helper:** `frontend/e2e/support/signIn.ts` — moved verbatim from T134's `oidcRoundTripEndToEnd.e2e.ts` so both suites can reuse `signIn`, `totp`, `freshCode`, etc.
- **Updated T134 e2e:** `frontend/e2e/oidcRoundTripEndToEnd.e2e.ts` now imports from `./support/signIn`; no case changes.
- **New e2e file:** `frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts` — 4 cases covering AC1–AC6.
- **Updated e2e runner:** `frontend/e2e/run.sh` creates an additional `signOut` USER account to keep T38 clear of per-email rate limits used by other suites.

## 3 · Test manifest

| Case | ACs | Coverage |
|---|---|---|
| AC1, AC2, AC5 after sign-out, sign-in stops at the password step and works | AC1, AC2, AC5 | Signs in, clicks "Sign out", follows the signed-out link, clicks "Sign in", asserts `/login` with password field, no `/app/callback` on the way, end-session request had `id_token_hint` and allowlisted `post_logout_redirect_uri`, then signs in again and lands home. |
| AC3 CONTROL: without sign-out, a second sign-in resumes silently | AC3 | Signs in, reloads `/app/sign-in`, clicks "Sign in", asserts `/app/callback` with no `/login`. |
| AC4 after sign-out the server issues no code to the same browser; before it, it does | AC4 | Sends a valid PKCE `/oauth2/authorize` with `maxRedirects: 0`; while signed in the answer is a code (control); after sign-out the answer is `/login`, even though a `JSESSIONID` cookie remains. |
| AC6 records T38 in `tasks.md` | AC6 | Record check. |

## 4 · Code-review findings

### 4.1 · Shared helper is a clean refactor

Moving T134's `signIn` machinery into `e2e/support/signIn.ts` avoids duplication and keeps T134's cases unchanged. The helper is excluded from vitest because `playwright.config.ts` matches only `*.e2e.ts`.

### 4.2 · The main case orders evidence correctly

The implementation records the end-session request rather than awaiting it. This prevents a broken sign-out from timing out before AC1 can assert the login page. AC1's login assertion comes before AC2's, so a skip of `/connect/logout` fails on AC1's own evidence (silent resume to `/app/home`) rather than on AC2's timeout.

### 4.3 · AC3 is the right control

Without signing out, reloading `/app/sign-in` and pressing "Sign in" resumes silently through `/app/callback`. This proves the password step in AC1 is caused by the sign-out, not by some other condition.

### 4.4 · AC4 uses a valid PKCE request

A direct `/oauth2/authorize` without `code_challenge` would be rejected as malformed regardless of session state, which would fail for the wrong reason. The implementation builds a full S256 PKCE request through the page's cookie jar with `maxRedirects: 0`, comparing only the redirect location's path (no query) so an authorization code is never printed in a failure message.

### 4.5 · Phase 7 hand checks confirm the gate fails when it should

The self-review reports:
- Skipping `/connect/logout` makes AC1 fail (silent resume) and AC4 fail (code issued), while AC3 passes as a control must.
- Removing `id_token_hint` makes the auth service not return to `/app/signed-out`, so AC1/AC4 fail.

These are the correct failure modes for a sign-out that does not really end the session.

## 5 · Strengths

1. **Correct scope:** same-browser sign-out, not Q15's cross-device revocation.
2. **Shared helper** avoids duplication with T134.
3. **End-session request recorded, not awaited**, so failures surface at the right assertion.
4. **Serial mode off**, so one failure does not hide others.
5. **AC3 control** proves causality.
6. **AC4 uses valid PKCE** and compares path only, avoiding wrong-reason failures and code leaks.
7. **Dedicated account** in `run.sh` avoids rate-limit interference from other suites.
8. **No production code changed**.
9. **Hand checks performed** against the main checkout with temporary edits to `endSession.ts`.

## 6 · Notes and limitations

1. **Independent `pnpm e2e` was not run** because the local stack was not available. The self-reported result is 19/19.
2. **AC2's exact assertions** (`id_token_hint` equals this session's token; return is `/app/signed-out`) were not observed to fail on their own in the self-review; each planted break failed earlier in the flow. This is acceptable because the planted breaks still fail the gate.
3. **Q15 / D-032 remains out of scope** and is correctly recorded as such.

## 7 · Conclusion

T38 adds the right browser-level gate for R19's same-browser half. The test is well-structured, with a clear control, correct PKCE construction, and safe failure messages. The frontend unit suite remains at **4093 / 4093** and TypeScript/oxlint are clean.

**Recommended verdict: accept the implementation.** Re-run `pnpm e2e` live when the stack is available to confirm independently.

---

| | |
|---|---|
| **E2E suite (self-reported)** | 19 / 19 |
| **Whole unit suite** | 4093 / 4093 |
| **TypeScript** | clean |
| **oxlint** | clean |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
