<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T136 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T136 — Enumeration gate (`tasks.md:249`; L4) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving login refusals are indistinguishable in copy, redirect and timing

T29 already proved, in the vitest harness, that hostile callbacks carrying state words produce one uniform SPA outcome. T134 replaced Spring's login page with auth's own `LoginPageFilter`, so the hosted page itself is now a surface where a state word or timing difference could leak. The backend timing leak has already been fixed (OQ-T136-1 → (a)). The remaining design work is choosing a tolerance and sample size for the live timing check, and deciding whether registration belongs in the same gate.

---

## 2 · Findings

### 2.1 · OQ-T136-1 is correctly locked to option (a): fix the backend first

**Issue:** Before the fix, `TotpAuthenticationProvider` refused unknown, pending, suspended, locked and deleted accounts before hashing, while an active account with a wrong password cost one ~500 ms hash. A prober could distinguish live accounts from non-live ones by timing.

**Severity:** High — direct enumeration vulnerability.

**Evidence:**
- 02 §Owner decision: commit `76c4a913` changed `TotpAuthenticationProvider` to spend one password hash on every refusal (dummy hash for unknown email, real password hash before usability check).
- Re-measured medians after the fix: active wrong password 504 ms, unknown 496 ms, pending 495 ms, suspended 498 ms, locked 500 ms, deleted 490 ms.
- Auth suite 803/803 after the change.

**Recommended brief amendment:**
> Keep OQ-T136-1 frozen at option (a). The e2e timing check validates the fix; it does not implement the fix.

---

### 2.2 · AC3 timing tolerance: 50 ms with 8 samples per state is sound

**Issue:** The question asks whether a tolerance is sound given a ~500 ms hash and 4-8 samples.

**Severity:** High — the tolerance must be wide enough for local Docker jitter yet narrow enough to catch the pre-fix gap (~500 ms vs ~8 ms).

**Evidence:**
- 02 §Re-measured live: spread of post-fix medians is ~14 ms (min 490 ms, max 504 ms).
- The pre-fix gap was ~490 ms (active wrong password ~507 ms vs unknown/deleted ~7 ms).
- A 50 ms tolerance is roughly 10% of the hash cost and ~3.5× the observed post-fix spread.

**Recommended brief amendment:**
> **AC3 — timing:** For each of the six refusal states, collect **8 samples** of the `POST /login` duration in an **interleaved, shuffled order**. Compute the median per state, then assert that every state's median is within **50 ms** of the overall median. Use Playwright's `request` API (not a full page navigation) so the measurement covers server-side processing and excludes SPA rendering. Discard the slowest and fastest sample per state if sample variance exceeds 100 ms, but record the discard count; if more than one discard per state is needed, fail the check as "too noisy to decide".
>
> Rationale: the ~500 ms password hash dominates; local Docker CPU jitter is expected to be small relative to that. 50 ms catches the pre-fix ~490 ms gap while tolerating the measured ~14 ms post-fix spread.

---

### 2.3 · The live check should NOT cover registration timing

**Issue:** The brief asks whether the live check should also cover registration.

**Severity:** Medium — scope boundary.

**Evidence:**
- 00 §2: password-reset request and resend verification took ~11–17 ms for unknown email, while registration took 579 / 749 ms over four samples, described as "not settled".
- 02 §OQ-T136-2: either measure registration properly in Phase 6 and fold it into OQ-T136-1 if it holds, or leave it.
- Registration is a different operation (account creation, not authentication) and its timing distribution is not yet characterized.

**Recommended brief amendment:**
> **AC3 covers login refusals only.** The live timing assertion runs against `POST /login` for the six account states. Registration timing is carried under **OQ-T136-2 (a)**: measure it in Phase 6 with the same statistical method; if it reveals an enumeration leak, open a follow-up task rather than widening T136's gate.

---

### 2.4 · AC2 must assert redirect, page and "nothing else"

**Issue:** A state could leak through a different redirect target, a different page, or extra content.

**Severity:** High — core behavior.

**Evidence:**
- 01 §AC2: unknown, pending, suspended, locked, deleted and active-wrong-password must give the same redirect and same page, and the SPA learns nothing more.
- 00 §2: before the backend fix, every state answered `302` to `/login?error`; the page was byte-identical with CSRF masked and showed one sentence.

**Recommended brief amendment:**
> **AC2 — live behavior:** For each of the six states:
> 1. Submit the login form via `page.request.post('/login', ...)`.
> 2. Assert response status is `302` and `Location` ends with `/login?error`.
> 3. Follow the redirect and fetch the rendered page HTML; assert it contains no words from the set `{unknown, pending, suspended, locked, deleted, active, wrong, password, email, account}` in error message text beyond the one uniform sentence.
> 4. Compare a normalized version of the HTML (CSRF token replaced with a placeholder) across all six states; assert it is byte-identical.
> 5. Assert the SPA callback receives no extra state parameter.

---

### 2.5 · AC4 sentinels: planted state word and planted delay

**Issue:** The live check must be shown to fail when it should.

**Severity:** High — validity.

**Recommended brief amendment:**
> **AC4 — planted failures:**
> - **State-word sentinel:** temporarily append a hidden `<span data-testid="leak">locked</span>` to `LoginPageFilter.java`'s error page (or an equivalent markup change), run the AC2 check, and assert it fails. Revert.
> - **Timing sentinel:** temporarily change the dummy hash path to skip hashing for one state (e.g., unknown email), run the AC3 check, and assert the timing check fails. Revert.

---

### 2.6 · AC1: keep T29's suite untouched and add the record

**Issue:** T29's vitest suite already covers the SPA-side indistinguishability of hostile callbacks.

**Severity:** Medium — regression guard.

**Evidence:**
- 00 §1: T29 has 60 cases using hostile fixtures; no timer keyed on cause, no state names in modules or copy.
- 01 §AC1: T29's suite still holds and its record names T136 too.

**Recommended brief amendment:**
> **AC1:** Do not modify `auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx`. Add a record check in the new e2e file that `spec/frontend/tasks.md` line 249 names T136 and cites `identityErrorsIndistinguishableAcrossAccountStates`.

---

### 2.7 · Test file and infrastructure

**Recommended brief amendment:**
> Add `frontend/e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts` (5 cases):
> 1. `copy and redirect are identical across all six states` (AC2).
> 2. `timing medians agree within 50 ms` (AC3).
> 3. `planted state word on the page fails the copy check` (AC4).
> 4. `planted timing gap fails the timing check` (AC4).
> 5. `tasks.md` record (AC5).
>
> Extend `frontend/e2e/run.sh` to create the six accounts needed, or use the admin API to move a single account through states. The run script already creates USER, MERCHANT and ADMIN; add commands for pending/suspended/locked/deleted test accounts.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T136-2 | Registration timing | Proposed (a): measure in Phase 6; if it holds, open a follow-up. Not part of T136. |

---

## 4 · Conclusion

T136's design is straightforward once the backend fix is in place. The main remaining choices are the timing tolerance and sample size, and the boundary with registration. A **50 ms tolerance on medians of 8 interleaved samples** is sound against the measured post-fix spread and easily catches the pre-fix ~490 ms leak. The live check should remain focused on login; registration timing should be measured separately under OQ-T136-2. The gate needs one Playwright e2e file and a small extension to the e2e account setup.

**Recommended verdict:** lock OQ-T136-1 at (a); keep OQ-T136-2 open as a separate Phase 6 measurement; proceed with the 5-case e2e suite and the 50 ms / 8-sample timing assertion. Findings 2.2 and 2.4 are the priority. Findings 2.5–2.7 are mechanical and should be folded in.
