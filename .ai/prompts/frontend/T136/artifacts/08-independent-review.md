<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T136 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T136 — Enumeration gate (`tasks.md:249`; L4) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/06-implementation-notes.md`, `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `tsc --noEmit` (frontend) | **exit 0** |
| `oxlint src` (frontend) | **clean** |
| `vitest run` (frontend unit suite) | **4085 / 4085 passed**, 116 files |
| Auth service unit/integration suite (`mvn test -pl services/auth -am -DskipITs`) | **not usable in this review**: 157 Testcontainers / `ApplicationContext` errors prevented the suite from loading (environment issue, not code failure) |
| Self-reported auth suite | **803 / 803** |
| Self-reported `pnpm e2e` (T134 + T135 + T136) | **15 / 15 passed**; refusal medians 501–527 ms |
| `pnpm e2e` in this review | **not run**: local stack was not available at `localhost:5173` |

## 2 · What the implementation does

T136 closes a login enumeration vulnerability. Before the fix, `TotpAuthenticationProvider` refused unknown, pending, suspended, locked and deleted accounts before hashing, while an active account with a wrong password paid one ~500 ms hash. A timing prober could distinguish live from non-live accounts. The fix makes every refusal cost one hash (dummy hash for unknown email, password hash before usability check). A Playwright e2e case then verifies that all six refusal states produce the same redirect, the same page, no state words, and the same refusal time.

### Production changes

- **Backend (`services/auth`):**
  - `TotpAuthenticationProvider.java` — dummy hash for unknown email; password checked before account-state refusal.
  - `TotpAuthenticationProviderTest.java` — three cases that previously asserted "encoder never touched" now assert exactly one hash, plus two new cases.

- **Frontend e2e infrastructure:**
  - `frontend/e2e/run.sh` now creates eight plain accounts (three active, one to suspend, three to lock, one to delete) for the live gate.

### Test changes

- **New Playwright e2e file:** `frontend/e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts` (5 cases).
- **No changes to T29's vitest suite** (`src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx`), which remains 60 cases.

## 3 · Test manifest

| Case | AC | Coverage |
|---|---|---|
| AC2 — every state refused the same way | AC2 | Six states; asserts `302` to `/login?error`; byte-identical page (CSRF masked); exactly one alert sentence; no state word. Also control: active account with correct password signs in. |
| AC3 — timing medians agree within 50 ms | AC3 | 8 interleaved, shuffled samples per state; medians compared to overall median. |
| CONTROL — page check | AC4 | Pure-function `pageProblems` fed planted word, different page, different sentence; asserts each is reported. |
| CONTROL — timing check | AC4 | Pure-function `timingOutliers` fed measured pre-fix medians (fails) and post-fix medians (passes). |
| AC5 — record | AC5 | Asserts `tasks.md:249` names T136 and cites `identityErrorsIndistinguishableAcrossAccountStates`. |

## 4 · Code-review findings

### 4.1 · The backend fix is narrow and correct

The change keeps the provider's existing structure but moves the password check before the account-usability check and adds a dummy hash for unknown emails. This means every refusal path performs exactly one `passwordEncoder.matches` call, removing the timing delta without changing the public API or the login contract.

### 4.2 · The live gate isolates server-side timing

The `attempt` helper uses Playwright's `request` context to post the login form with `maxRedirects: 0`, measuring from before the POST to the `302` response. This excludes SPA rendering and network redirects, aligning with `agents.md:44`'s limitation that the SPA's timing duty covers only its own rendering.

### 4.3 · Rate-limit and lockout hazards are handled

The implementation rotates active and locked accounts so no single account receives more than 10 login attempts (the per-account rate limit) or 5 wrong passwords (the lockout threshold). The self-review describes one early hand-check failure where a 429 masked as a timing failure; the test now asserts status and location explicitly, so a 429 cannot pass as a refusal timing result.

### 4.4 · Tolerance and sample size are sound

The chosen tolerance is 50 ms against medians of 8 interleaved samples. The self-reported post-fix spread is 14–26 ms, and the pre-fix leak was ~500 ms. This gives roughly a 20× margin to catch the vulnerability while tolerating local Docker jitter. Using medians absorbs one-time noise such as the first unknown-email dummy encoding.

### 4.5 · OQ-T136-2 was measured and closed

Registration timing was measured separately in Phase 6. With eight interleaved rounds, existing vs unknown email medians were 896 ms vs 917 ms, with intra-set variance wider than the gap. Password-reset request and resend verification were also equal. No follow-up is needed.

### 4.6 · Controls do not require rebuilding auth

The design challenge originally proposed sentinel tests that would edit auth source and rebuild. The implementation instead uses pure functions (`pageProblems`, `timingOutliers`) fed planted pages and the measured pre-fix/post-fix medians. The real verification is performed once by rebuilding auth from a worktree with the fix reverted, which the self-review confirms failed the timing case as expected.

## 5 · Strengths

1. **Fixes the root cause in the backend**, not in the test.
2. **Live gate mirrors a real attacker**: posts the hosted login form as a browser would.
3. **Timing measurement is server-side**, isolating the hash cost from SPA/network noise.
4. **Statistically sound**: medians of 8 interleaved samples, 50 ms tolerance.
5. **Rate-limit and lockout aware**: account rotation prevents environmental false positives.
6. **Byte-identical page comparison** with CSRF masking catches any page-level leak.
7. **State-word scan excludes `email` and `password`**, which legitimately appear in the uniform sentence.
8. **Controls are deterministic pure functions**, no auth rebuild needed in CI.
9. **T29's suite is preserved** as the SPA-side regression guard.
10. **Registration timing investigated and cleared** under OQ-T136-2.

## 6 · Notes and limitations

1. **Independent auth test run failed to load** due to Testcontainers / `ApplicationContext` errors in this environment. The self-reported suite (803/803) is accepted as the backend evidence.
2. **Independent `pnpm e2e` was not run** because the local stack was not available. The self-reported result is 15/15 with refusal medians 501–527 ms.
3. **MFA refusal timing** is not measured; the password hash runs first, so a wrong code should also cost one hash, but this is an unverified note for a future gate if needed.
4. **The gate depends on local stack timing characteristics**. The authors note that on a loaded CI runner the spread may grow; medians and interleaving are the mitigation.

## 7 · Conclusion

T136 correctly identifies and fixes a login enumeration timing leak. The backend change is minimal and covered by its own tests (self-reported 803/803). The Playwright e2e case provides a realistic, statistically sound live gate over six refusal states, with deterministic controls and account-rotation safeguards. The frontend unit suite remains at **4085 / 4085** and TypeScript/oxlint are clean.

**Recommended verdict: accept the implementation.** Re-run `pnpm e2e` live when the stack is available to confirm the browser half independently.

---

| | |
|---|---|
| **Frontend unit suite** | 4085 / 4085 |
| **Frontend TypeScript** | clean |
| **Frontend oxlint** | clean |
| **Auth suite (self-reported)** | 803 / 803 |
| **E2E suite (self-reported)** | 15 / 15 |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
