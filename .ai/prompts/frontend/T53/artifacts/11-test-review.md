<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T53 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T53 — Reset success is same-device |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2193 / 2193 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T53/artifacts/10-mutation-harness.py` | **13/13 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **1 disagreement** (TR62) |

The whole-suite result matches the Phase 10 claim of a fully green 2193/2193 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. It added six mutants and corrected one assertion.

### 1. TR62 corrected a real hole in the URL leak assertion

**Change:** The AC8 case now decodes `window.location` with `decodeURIComponent` and normalizes `+` to spaces before searching for `NEW_PASSWORD`.

**Why it matters:** `NEW_PASSWORD` is `"a new password nobody has used"`. If the screen leaked it into a URL query, it would appear as `a%20new%20password...`, and a raw `toContain(NEW_PASSWORD)` would miss the leak entirely.

**Key lesson:** Designing the attack (TR62) revealed the assertion was insufficient. The case was fixed before the mutant was committed.

### 2. The canary was replaced with a stronger one

**Change:** TR60 (suppress success branch only, 1 kill) was replaced by TR63 (blank the screen outright, 19 kills).

**Why it matters:** A canary that only suppresses one branch can die while the suite still sees most of the screen. TR63 ensures that if the screen stops rendering, every rendering case fails.

### 3. New mutants close the Phase 8 gaps

| Row | What it tests | Kills | Notes |
|---|---|---|---|
| **TR61** | Token written to `sessionStorage` | 5, across 3 files | AC7 is now load-bearing; L16 is held by multiple tree-wide instruments |
| **TR62** | Password leaked into real URL | 3 | Also corrected the assertion it attacks |
| **TR64** | Bearer attached to public call | 1 | AC2 isolated |
| **TR65** | One click sends two resets | 4 | Kills the one-request case and the T175 census |
| **TR66** | Token rendered in failure state | 1 | AC9 isolated |
| **TR63** | Screen renders nothing | 19 | New canary |

### 4. AC3's StrictMode clause remains partially unisolated

**Finding:** TR65 sends twice unconditionally, so it kills both the plain one-request case and the StrictMode case. A mutant that sends twice *only* under StrictMode would require moving the submit into an effect, which is a different (and undesirable) screen architecture.

**Honest position:** The clause is asserted and the screen's shape makes it true, but it is not independently measured by a mutant.

---

## Test review findings

### R1 — The URL assertion fix is the most valuable change
· **Severity:** **Positive**
· **Evidence:** `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx:328-339` now decodes every URL before searching for credentials.
· **Assessment:** This was a real security-assertion bug caught by mutation design. Without the fix, a password leak would have been missed.
· **Recommendation:** None.

### R2 — The new canary is properly broad
· **Severity:** **Positive**
· **Evidence:** TR63 blanks the screen and kills 19 of 24 cases; the 5 survivors are the pure controls and source scans.
· **Assessment:** This is what a canary should do: prove the suite sees the screen. Every rendering case fails; every non-rendering case survives.
· **Recommendation:** None.

### R3 — AC7/AC8 are now load-bearing
· **Severity:** **Positive**
· **Evidence:** TR61 leaks the token to `sessionStorage` and kills 5 cases across 3 files. TR62 leaks the password to the real URL and kills the AC8 case plus its control.
· **Assessment:** Phase 8 correctly ranked this as the sharpest missing row. The controls now have teeth.
· **Recommendation:** None.

### R4 — AC2 and AC9 each have an isolated mutant
· **Severity:** **Positive**
· **Evidence:** TR64 attaches a bearer to the public call and kills exactly the AC2 case. TR66 renders the token in the failure state and kills exactly the AC9 case.
· **Assessment:** Both gaps from Phase 8 are closed.
· **Recommendation:** None.

### R5 — TR65 is the right trade-off for the StrictMode clause
· **Severity:** **Positive**
· **Evidence:** TR65 kills the one-request case and the StrictMode case by sending twice unconditionally. The Phase 10 notes explicitly state that a StrictMode-only double-submit mutant is not expressible as a one-line source edit.
· **Assessment:** The partial closure is honestly recorded rather than papered over. The clause remains asserted directly.
· **Recommendation:** None.

### R6 — Existing mutants still kill
· **Severity:** **Positive**
· **Evidence:** TR52–TR59 were re-run and still kill as before.
· **Assessment:** The new mutants did not weaken the existing instruments.
· **Recommendation:** None.

### R7 — No production code changed
· **Severity:** **Positive**
· **Evidence:** `git status` shows only test and artifact changes.
· **Assessment:** Phase 10 stayed within scope.
· **Recommendation:** None.

---

## Gap ledger status

| Phase 8 gap | Status |
|---|---|
| I8 — AC7/AC8 controls not load-bearing | **Closed** by TR61/TR62 |
| I9 — AC2 unmutated | **Closed** by TR64 |
| I9 — AC9 unmutated | **Closed** by TR66 |
| I9 — AC3 StrictMode clause | **Partially closed** — honestly recorded |
| I10 — canary too narrow | **Closed** by TR63 |

---

## Verdict

Phase 10's test changes are complete and sound. The corrected URL assertion is the standout fix: a real hole in a security case was found and closed. The new canary is broad, and the Phase 8 gaps are either closed or honestly recorded as partial.

No further test changes are required for T53.

Final verification is clean: **28/28** in the affected suites, **2193/2193** in the whole suite, and **13/13 regressions killed** in the harness with no survivors and no broken rows.

**TR62 disagreement.** The harness expected TR62 to be killed only inside this task's files, but it also killed one case in `src/profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx`. The kill is real and correct — the mutant leaks the password into `window.location.search`, and the profile suite's control or restore-check reads it back — but the attribution is inherited rather than own. The AC8 case and its control in the named suite both fail as intended, so the instrument is working.

**Phase 11 complete.** No production code changed.
