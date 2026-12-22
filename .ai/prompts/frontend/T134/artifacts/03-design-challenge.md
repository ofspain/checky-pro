<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T134 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T134 — OIDC round trip (`tasks.md:246`; L1) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving the sign-in gate in a real browser against the real auth service

T134 is the first release gate. It cannot be a unit or mutation-tested suite because its value is the integration with the real identity provider (Spring Authorization Server behind the edge). The challenge is to design a Playwright end-to-end test that runs against the local stack, verifies the OIDC round trip, checks L1 on the wire, checks L3 after it, and handles the known MFA gap without weakening R9.

---

## 2 · Findings

### 2.1 · OQ-T134-1 must be locked to option (a): backend task first for MFA sign-in

**Issue:** A MERCHANT or ADMIN account must have MFA enrolled, but the auth service's default `/login` form has no field for the TOTP code. Today a real browser cannot sign in an MFA account.

**Severity:** High — release-gate blocker.

**Evidence:**
- 00 §3: MERCHANT with TOTP enrolled stays on `/login`; there is nowhere to type the code.
- `bin/smoke` works only by injecting the field manually.
- T27/T29 previously raised this as an open question against R9.
- OQ-T134-1 options: (a) backend adds MFA field, (b) accept no-MFA only and record known failure, (c) inject field like smoke (not faithful).

**Recommended brief amendment:**
> Lock option (a). The backend task (outside this spec) adds an optional `mfaCode` field to the auth login page/template. Once that is in place, T134 covers both the no-MFA account and the MFA account. Until then, the gate cannot pass for MERCHANT/ADMIN, and the release is blocked. Do not choose (b) or (c): (b) leaves R9 unverified, and (c) proves something a real user cannot do.

---

### 2.2 · OQ-T134-2 must be locked to option (a): `@playwright/test` as a dev dependency, run in Docker

**Issue:** L13 names Playwright. A hand-rolled Chrome driver is possible but adds maintenance risk.

**Severity:** High — tooling decision.

**Evidence:**
- L13: Playwright is the chosen browser tool.
- 00 §2: No browser test exists; `@playwright/test` is not a dependency.
- OQ-T134-2 options: (a) `@playwright/test` + pinned Docker image, (b) headless Chrome over CDP.

**Recommended brief amendment:**
> Lock option (a). Add `@playwright/test` to `frontend/devDependencies`. Add a `pnpm e2e` script that runs Playwright tests and is **not** part of `pnpm test` or the vitest harness. Use the Playwright Docker image whose tag matches the installed `@playwright/test` version, running on the edge's network (`host` or the `infra/local` compose network). Document this in the runbook.

---

### 2.3 · A hand-driven integration gate is the right evidence for this task

**Issue:** Phase 2 asks whether a hand-driven check against the stack is enough evidence, given the harness cannot run it.

**Severity:** Medium — process.

**Evidence:**
- The task is a release gate against a real identity provider; jsdom cannot simulate the hosted login page or the auth service's session cookie.
- Constraint: "A gate, not a unit suite: it needs the stack, so it stays out of `pnpm test` and the vitest harness. Its 'mutants' are checked by hand, by breaking the stack's behaviour, not the SPA's."

**Recommended brief amendment:**
> Accept that the gate is run manually against the local stack. The artifact of a passing run is the Playwright report/video and the logs. The "mutants" are not machine-applied; they are hand-driven checks listed in the test file or runbook (e.g., misconfigure the redirect URI, omit the verifier, tamper with state/nonce, use an expired code, disable MFA field). This is appropriate for an integration gate.

---

### 2.4 · Playwright configuration and project layout

**Issue:** The test must target the edge origin, run in Docker, and avoid committed credentials.

**Severity:** Medium — mechanics.

**Evidence:**
- 00 §2: Edge at `http://localhost:5173`, SPA and issuer on one origin.
- Constraint: "Accounts are made per run (`bin/dev-account`); no password or token is committed."

**Recommended brief amendment:**
> Add `frontend/e2e/oidcRoundTripEndToEnd.spec.ts` and `frontend/playwright.config.ts`:
> - `baseURL: 'http://localhost:5173'`.
> - One project, `chromium`, using the Playwright Docker image.
> - `bin/dev-account` is called in a setup step or before the test run to create the account; the username/password are passed via environment variables, not committed.
> - Test output (report, screenshots, videos) goes to `frontend/e2e-results/` and is gitignored.

---

### 2.5 · AC1: a real person can sign in end to end

**Issue:** The test must drive the browser through the hosted login page and land signed in on `/app/home`.

**Severity:** High — core gate.

**Evidence:**
- AC1: "A browser round trip completes: the sign-in button, the hosted login page, back to `/app/callback`, landing on `/app/home` signed in, against the real auth service."
- 00 §3: No-MFA account lands on `/app/home`; heading "Home"; nothing in storage afterwards.

**Recommended brief amendment:**
> In `oidcRoundTripEndToEnd.spec.ts`:
> 1. `page.goto('/app/home')` (unauthenticated) and expect redirect/sign-in offer.
> 2. Click the sign-in button.
> 3. Wait for navigation to the auth service's `/oauth2/authorize` and then the hosted `/login`.
> 4. Fill `username`, `password`, (and later `mfaCode`), click submit.
> 5. Wait for callback and final navigation to `/app/home`.
> 6. Assert the page heading is "Home" and a sign-out option is visible.

---

### 2.6 · AC2: verify L1 on the wire

**Issue:** The authorize and token requests must conform to PKCE public-client rules.

**Severity:** High — security gate.

**Evidence:**
- AC2: "The authorize request carries `code_challenge_method=S256`, a `state` and a `nonce`, and the exact registered `redirect_uri`; the token request carries the verifier and no client secret."
- L1: authorization code with PKCE, no client secret, state and nonce validated, exact-match redirect URIs.

**Recommended brief amendment:**
> Use Playwright request interception:
> - `page.waitForRequest` / `route` on the authorize redirect. Assert the URL query contains `response_type=code`, `code_challenge_method=S256`, non-empty `code_challenge`, `state`, `nonce`, and `redirect_uri` exactly equal to the registered SPA callback (e.g., `http://localhost:5173/app/callback`).
> - Intercept the token POST to `/oauth2/token`. Read the PKCE verifier from `sessionStorage` (key used by `pkce.ts`) and assert the request body contains `code_verifier=<verifier>` and **no** `client_secret`.
> - Assert the ID token's nonce matches the nonce stored before the redirect.

---

### 2.7 · AC3: no token in SPA storage, URL, or SPA-set cookies after exchange

**Issue:** L3 says tokens are in memory only. The SPA should not persist tokens in storage or cookies, and should clean up PKCE items after exchange.

**Severity:** High — security gate.

**Evidence:**
- AC3: "No token in `localStorage`, `sessionStorage`, cookies the SPA sets, or the URL; the PKCE items are gone."
- Phase 2 question: "Which cookies can the SPA set at all? The auth service's session cookie is not the SPA's."

**Recommended brief amendment:**
> After landing on `/app/home`, run `page.evaluate` and assert:
> - `localStorage.length === 0`.
> - `sessionStorage` contains none of the SPA's PKCE keys (`pkceVerifier`, `oidcState`, `oidcNonce`, `returnTarget` or whatever keys `pkce.ts` uses).
> - The URL is `/app/home` with no `code`, `state`, or token parameters.
> - The SPA has not set any cookies (check `document.cookie` for names the SPA would use; the auth service's own session cookie is expected and is not the SPA's).
>
> **Answer to the Phase 2 question:** The SPA should set **no cookies at all**. The only cookie visible on the origin is the auth service's session cookie, which it sets and manages. That cookie is not the SPA's and does not contain the access token.

---

### 2.8 · AC4: allowlisted return target honored, outside target falls back to home

**Issue:** The return target mechanism must work in the real round trip.

**Severity:** Medium — UX/security.

**Evidence:**
- AC4: "An allowlisted return target is honoured, an outside one falls back to home."
- `returnTarget.ts` in `src/auth/` manages the allowlist.

**Recommended brief amendment:**
> Add two tests:
> 1. Start from `/app/sign-in?returnTo=/app/invoices` (allowlisted). After sign-in, assert the final URL is `/app/invoices`.
> 2. Start from `/app/sign-in?returnTo=https://evil.example` (not allowlisted). After sign-in, assert the final URL is `/app/home`.
>
> These reuse the same sign-in flow as AC1 and only change the starting URL and final assertion.

---

### 2.9 · AC5: MFA account signs in the same way

**Issue:** Once the backend adds the MFA field, the same round trip must work for a TOTP-enrolled account.

**Severity:** High — release gate for privileged roles.

**Evidence:**
- AC5: "An MFA account signs in the same way, typing its code where the page asks. Today this fails (00 §3)."
- 00 §3: MERCHANT with TOTP stays on `/login` because there is no `mfaCode` field.

**Recommended brief amendment:**
> After the backend task from OQ-T134-1 (a) lands, add an MFA test:
> 1. Create a TOTP-enrolled MERCHANT account (or use a seeded one).
> 2. Generate the current TOTP code from the shared secret (the test can read it from the account-creation output or env).
> 3. Fill username, password, and `mfaCode`, submit.
> 4. Assert landing on `/app/home` signed in and L1/L3 checks pass.
>
> Until the backend field is added, this test should be skipped or marked as a known failure, and the release gate is blocked.

---

### 2.10 · Hand-driven mutant checks

**Issue:** The harness cannot run against the live stack. We still need evidence that the gate would catch regressions.

**Severity:** Medium — confidence.

**Evidence:**
- Constraint: "Its 'mutants' are checked by hand, by breaking the stack's behaviour, not the SPA's."

**Recommended brief amendment:**
> Document hand-driven checks in the test file or runbook. For each, run the e2e test and confirm it fails:
> 1. **Wrong redirect URI:** change the registered redirect URI in the auth service so it no longer matches the SPA's callback.
> 2. **Missing PKCE verifier:** clear the verifier from sessionStorage before the callback.
> 3. **Tampered state/nonce:** modify the stored state or nonce before the callback.
> 4. **Expired authorization code:** wait for the code to expire before callback.
> 5. **No MFA field:** verify the MFA test fails when the backend field is absent.
> 6. **Token in storage:** inject a mock that leaves the access token in `sessionStorage` and assert the L3 check fails.
>
> These are run manually during gate validation, not in CI on every commit.

---

### 2.11 · The e2e suite stays out of the vitest harness and `pnpm test`

**Issue:** Standard constraint.

**Severity:** Low — separation.

**Evidence:**
- Constraint: "A gate, not a unit suite: it needs the stack, so it stays out of `pnpm test` and the vitest harness."

**Recommended brief amendment:**
> `pnpm test` continues to run only vitest unit tests. `pnpm e2e` runs Playwright. CI can call `pnpm e2e` only when the full local stack is available.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T134-1 | How is MFA sign-in enabled? | Owner/backend decision; option (a) is proposed and blocks the gate until done. |
| OQ-T134-2 | Which browser tool? | Owner decision; option (a) is proposed and aligns with L13. |

---

## 4 · Conclusion

T134 should be a Playwright end-to-end gate that runs against the real local stack. The main design work is locking both open questions to option (a), accepting hand-driven checks for a gate that cannot be mutation-tested, and structuring the spec to verify L1 on the wire and L3 in storage. The MFA gap must be fixed in the backend first; until then the gate is blocked. AC3 is clarified: the SPA sets no cookies; the auth service's session cookie is expected and separate.

**Recommended verdict:** lock OQ-T134-1 and OQ-T134-2 to option (a), accept hand-driven gate checks, and proceed. Findings 2.4–2.10 (Playwright config, AC1–AC5, hand-driven mutants) are the priority. Finding 2.11 is mechanical and should be folded in.
