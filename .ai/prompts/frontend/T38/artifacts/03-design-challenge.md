<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T38 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T38 — `signOutThenSignInRequiresCredentials` (`tasks.md:66`; R19) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: testing that sign-out really ends the SAS session in the same browser

T35/T36 already proved the SPA clears its own memory and calls `/connect/logout`. T38 must prove the SAS session itself ends, so that a subsequent sign-in in the same browser stops at the hosted `/login` password step. Because the observable behavior depends on the real auth service's session cookie, the gate must run in a browser against the local stack, reusing T134's account setup and sign-in helper.

---

## 2 · Findings

### 2.1 · OQ-T38-1 must be locked to option (a): build T38 now

**Issue:** `tasks.md:66` tags T38 "Blocked on Q15", but Q15 is about cross-device session revocation (revoke-all / password reset), not the same-browser flow.

**Severity:** High — scope and scheduling decision.

**Evidence:**
- 00 §1: T38 covers sign-out **in this browser**, then sign-in. Q15/D-032 covers ending sessions of **other** devices.
- 00 §1: the same-browser half is already built: T36 ends the SAS session through `/connect/logout`; T37 lands on `/app/signed-out`; auth's end-session read-back bug is fixed.
- 00 §2: live probe confirmed the behavior holds today.
- 02 §Owner context: owner asked for T38 once every other buildable task had closed.

**Recommended brief amendment:**
> Lock option (a). Build T38 now as a browser e2e gate. Do not edit `spec/` or remove the "Blocked on Q15" tag; record in the implementation notes that the tag concerns Q15's cross-device half and does not apply to T38's same-browser scope.

---

### 2.2 · OQ-T38-2 must be locked to option (a): share `signIn` via `e2e/support/signIn.ts`

**Issue:** T38's e2e case needs the same `signIn` flow as T134. Copying it creates duplication; a shared helper is cleaner.

**Severity:** Medium — maintainability.

**Evidence:**
- 02 §Files: create `frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts`; reuse `signIn` from T134's file.
- 02 §OQ-T38-2: (a) move to `e2e/support/signIn.ts`; (b) copy it.

**Recommended brief amendment:**
> Lock option (a). Move T134's `signIn` helper and its TOTP utility to `frontend/e2e/support/signIn.ts`. Update `frontend/e2e/oidcRoundTripEndToEnd.e2e.ts` to import it. `frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts` imports the same helper.

---

### 2.3 · AC1: the happy path must stop at `/login` after sign-out

**Issue:** Need a browser-level assertion that the second sign-in shows the password step and does not silently resume.

**Severity:** High — core behavior.

**Recommended brief amendment:**
> **AC1 case:**
> 1. Sign in a plain USER (reusing `signIn`).
> 2. Click "Sign out".
> 3. Assert the browser lands on `/app/signed-out`.
> 4. Click "Sign in" on `/app/signed-out`.
> 5. Assert the browser is redirected through `/oauth2/authorize` and stops at `/login`.
> 6. Assert the `/login` page has a password field.
> 7. Sign in with the same password; assert landing on `/app/home`.

---

### 2.4 · AC2: sign-out uses the end-session endpoint with correct parameters

**Issue:** The SPA must end the SAS session through `/connect/logout` with `id_token_hint` and an allowlisted `post_logout_redirect_uri`.

**Severity:** High — protocol correctness.

**Recommended brief amendment:**
> **AC2 assertion:** Intercept or observe the navigation to `/connect/logout` and assert:
> - the path is `/connect/logout`,
> - query parameters include `id_token_hint` (non-empty),
> - query parameters include `post_logout_redirect_uri` matching the allowlisted `/app/signed-out`.
>
> Playwright can observe this via `page.waitForURL` with a predicate, or by registering a `request`/`route` handler.

---

### 2.5 · AC3: control — without sign-out, a second sign-in resumes silently

**Issue:** Need to prove that the password step in AC1 is caused by the sign-out, not by some other condition.

**Severity:** High — causality.

**Recommended brief amendment:**
> **AC3 control case:**
> 1. Sign in.
> 2. Without signing out, navigate directly to `/app/sign-in` and click "Sign in".
> 3. Assert the flow resumes silently: `/oauth2/authorize` → `/app/callback` (with a code) → `/app/home`, with no `/login` stop.
>
> This confirms the SAS session cookie still authenticates when sign-out has not happened.

---

### 2.6 · AC4: after sign-out, a direct authorize request redirects to `/login`

**Issue:** Need to prove the auth server's session is gone, even though a `JSESSIONID` cookie may still be present.

**Severity:** High — server-side session termination.

**Recommended brief amendment:**
> **AC4 case:** After the sign-out in AC1, directly navigate the same browser to `/oauth2/authorize?client_id=checky-spa&redirect_uri=...&response_type=code&scope=openid&state=...&nonce=...`.
> Assert the response is a redirect to `/login`, not an authorization code.

---

### 2.7 · AC5: the password step is working

**Issue:** AC1 already signs in again with the password and lands home; this AC is satisfied by the same steps. Make it explicit.

**Severity:** Low — explicitness.

**Recommended brief amendment:**
> **AC5 assertion:** In the AC1 case, after the second `/login` password step, assert the final URL is `/app/home` and the page shows the authenticated home screen.

---

### 2.8 · AC6: the record

**Issue:** Standard.

**Severity:** Low.

**Recommended brief amendment:**
> Add a case that reads `spec/frontend/tasks.md` and asserts line 66 names `signOutThenSignInRequiresCredentials`.

---

### 2.9 · Hand check: skipping `/connect/logout` must fail AC1 and AC2

**Issue:** A verification that the test can detect a broken sign-out.

**Severity:** Medium — validity.

**Recommended brief amendment:**
> As a hand check (the dev server serves the main checkout):
> 1. Temporarily edit `frontend/src/auth/endSession.ts` (or the equivalent module) to skip the `/connect/logout` call.
> 2. Run `pnpm e2e` for T38.
> 3. Assert AC1 fails (second sign-in resumes silently) and AC2 fails (no `/connect/logout` observed).
> 4. Revert the edit.

---

### 2.10 · Test file structure

**Recommended brief amendment:**
> Create `frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts` with four test cases:
> 1. `AC1, AC2, AC5 sign out then sign in requires the password step and works`.
> 2. `AC3 without signing out, a second sign-in resumes silently`.
> 3. `AC4 after sign-out, a direct authorize request redirects to login`.
> 4. `AC6 records T38 in tasks.md`.
>
> The file uses the shared `signIn` helper from `frontend/e2e/support/signIn.ts`.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T38-1 | Build despite "Blocked on Q15" tag? | Owner decision; option (a) is recommended. |
| OQ-T38-2 | How to share `signIn`? | Owner decision; option (a) is recommended. |

---

## 4 · Conclusion

T38 is buildable now because its scope is the same browser, while Q15 concerns other devices. The gate should be a four-case Playwright e2e file that reuses T134's `signIn` helper via a new shared `e2e/support/signIn.ts`. The main design work is locking both open questions to option (a), defining the AC1/AC2/AC3/AC4 assertions, and performing the hand check that skipping `/connect/logout` fails the gate.

**Recommended verdict:** lock OQ-T38-1 and OQ-T38-2 to option (a), create the shared helper and the four-case e2e file, and perform the hand check. Findings 2.3–2.6 are the priority. Findings 2.7–2.10 are mechanical and should be folded in.
