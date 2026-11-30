<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T55 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/changePasswordRequiresCurrentPassword.test.tsx` | **24 / 24 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2238 / 2238 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T55/artifacts/10-mutation-harness.py` | **18/18 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **2 disagreements** (TR86, TR95) |

The whole-suite result matches the Phase 10 claim of a fully green 2238/2238 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. It added eight mutants and rewrote one test case.

### 1. The success-focus case was vacuous and is now real

**Change:** `changePasswordRequiresCurrentPassword.test.tsx:421-447` now moves focus into the current-password field before submitting, then asserts success moves focus back to the heading.

**Why it matters:** The previous version asserted the heading had focus after success, but arrival already put focus on the heading. A screen that only focused on arrival would pass. TR96 (focus only on arrival) now kills this case.

### 2. TR81 was repaired to isolate AC4

**Change:** TR81 now swaps both the import and the call site to `createPublicAuthApi`.

**Why it matters:** Before the repair, TR81 threw a `ReferenceError` and killed eleven cases across multiple files, including the build gate. Three of those cases had no other targeted row, so the broken row hid real gaps. After repair, TR81 kills only the bearer assertion.

### 3. Eight new mutants close the gaps revealed by the repair

| Row | Target | Kills | Assessment |
|---|---|---|---|
| **TR92** | AC1 signed-in half — heading renders | 2 | Verifies the screen actually renders when signed in |
| **TR93** | AC2 distinctness — both fields have the same label | 2 | A count of two fields cannot see identical labels; this can |
| **TR94** | AC8 storage half — current password written to sessionStorage | 1 | Closes the storage gap left when the spy control was added |
| **TR95** | AC10 arrival focus — focus only on success | 1 | Verifies focus moves on arrival |
| **TR96** | AC10 success focus — focus only on arrival | 1 | Verifies focus moves on success |
| **TR97** | AC3 body — passwords swapped | 1 | Verifies the request body carries the right fields |
| **TR98** | AC5 control — guard fires for every password | 6 | Intrinsic: the control is the happy path, so any break cascades |
| **TR99** | AC7 reject arm — dropped connection leaves screen submitting | 2 | Verifies the reject arm handles network failure |

### 4. Coverage claim: every case has a targeted row

Phase 10 reports 24 cases, 18 killed by the canary, 6 legitimate canary survivors, and **zero cases killed only by the canary**. The six legitimate survivors are:
- Two source scans (`parseAs: 'stream'`, no English literals)
- Two pure boundary cases (identity and reset control)
- One pure catalogue control
- The gate case (a blanked screen still redirects)

---

## Test review findings

### R1 — The success-focus fix is the most important change
· **Severity:** **Positive**
· **Evidence:** `changePasswordRequiresCurrentPassword.test.tsx:421-447` now starts focus in the field, submits, and asserts it returns to the heading. TR96 kills exactly this case.
· **Assessment:** This closes the same hole the failure-focus case had. The comment honestly records why the previous version was vacuous.
· **Recommendation:** None.

### R2 — TR81's repair exposes the broken-mutant lesson
· **Severity:** **Positive**
· **Evidence:** Phase 10 notes that before repair, TR81 killed eleven cases due to a `ReferenceError`, including the build gate. After repair, it kills one.
· **Assessment:** The self-review correctly identifies that a broken mutant inflates apparent coverage. The repair is honest and the re-audit found three cases that needed new rows.
· **Recommendation:** None.

### R3 — TR95/TR96 make focus load-bearing
· **Severity:** **Positive**
· **Evidence:** TR95 focuses only on success; TR96 focuses only on arrival. Each kills exactly its target case.
· **Assessment:** The asymmetry between arrival/success focus and failure focus preservation is now fully measured.
· **Recommendation:** None.

### R4 — TR93 catches a real UI defect that a count cannot
· **Severity:** **Positive**
· **Evidence:** TR93 makes both password fields carry the same label and kills two cases.
· **Assessment:** This is a strong mutant because a visitor cannot use two identically-labelled password fields, yet a simple count of two fields would pass.
· **Recommendation:** None.

### R5 — TR97 isolates the request body
· **Severity:** **Positive**
· **Evidence:** TR97 swaps the two passwords in the request body and kills only `sends ONE POST to /accounts/me/password carrying both passwords`.
· **Assessment:** AC3's body is now load-bearing independently of the bearer assertion.
· **Recommendation:** None.

### R6 — TR98's broad kill is honestly explained
· **Severity:** **Positive**
· **Evidence:** TR98 removes the empty-current-password guard and kills six cases.
· **Assessment:** The control case's claim is the happy path, so any mutant that breaks the guard cascades. The Phase 10 notes record this as an intrinsic limit rather than smoothing it over.
· **Recommendation:** None.

### R7 — TR99 closes the reject-arm gap
· **Severity:** **Positive**
· **Evidence:** TR99 makes the reject handler a no-op, leaving the screen in `submitting` state. It kills the dropped-connection failure case and the byte-identical comparison.
· **Assessment:** AC7's reject arm is now load-bearing.
· **Recommendation:** None.

### R8 — TR86 disagreement remains correctly carried
· **Severity:** **Positive**
· **Evidence:** TR86 is still predicted as a survivor but kills two cases. Phase 10 leaves the disagreement standing.
· **Assessment:** The disagreement records that a prediction was tested and falsified. The suite is stronger than the plan predicted, and OQ-T53-5 remains open.
· **Recommendation:** None.

### R9 — No production code changed
· **Severity:** **Positive**
· **Evidence:** `git status` shows only test file changes.
· **Assessment:** Phase 10 stayed within scope.
· **Recommendation:** None.

### R10 — The coverage claim is auditable
· **Severity:** **Positive**
· **Evidence:** Phase 10 lists the 24 cases, the 6 legitimate canary survivors, and asserts zero cases killed only by the canary.
· **Assessment:** The claim is specific enough to verify against the harness output. If any case were canary-only, it would be visible.
· **Recommendation:** None.

### R11 — FU-T42-1 flakiness is still present
· **Severity:** **Minor**
· **Evidence:** During independent verification, one whole-suite run failed the success-focus case (`document.activeElement` was `<body>` instead of the heading). A second whole-suite run passed 2238/2238; the T55 file in isolation also passed.
· **Assessment:** This matches the load-sensitive cross-file flakiness recorded in Phase 7 and carried as FU-T42-1. It is not caused by T55's new tests, but T55's tests are exposed to it.
· **Recommendation:** None for T55; continue carrying FU-T42-1.

### R12 — The harness leaves mutated files behind
· **Severity:** **Minor**
· **Evidence:** After the background harness reported completion, `git status` showed `ChangePasswordScreen.tsx` modified. The whole suite failed until files were restored with `git checkout --`.
· **Assessment:** The harness does not reliably restore the working tree after its final row. This is a process hazard for review phases, not a defect in T55's tests.
· **Recommendation:** Always verify `git status` after a harness run and restore before committing or reporting baseline numbers.

---

## Gap ledger status

| Phase 8/9 gap | Status |
|---|---|
| AC1 gate half unmeasured | **Closed** by TR90 |
| AC11 reset control unmeasured | **Closed** by TR91 |
| Success focus vacuous | **Closed** by rewritten case + TR96 |
| TR81 broken/imprecise | **Closed** by repair |
| AC3 body unmeasured after TR81 repair | **Closed** by TR97 |
| AC5 control unmeasured after TR81 repair | **Closed** by TR98 |
| AC7 reject arm unmeasured after TR81 repair | **Closed** by TR99 |
| AC2 field distinctness | **Closed** by TR93 |
| AC8 storage half | **Closed** by TR94 |
| AC1 signed-in half | **Closed** by TR92 |

Remaining honest limits:
- TR98's broad kill is intrinsic to the control case.
- OQ-T55-5 (rate-limit notice unwired) and OQ-T53-5 (contract error gap) remain carried.
- FU-T43-2 (transport helper duplication) remains carried.

---

## Verdict

Phase 10's test changes are complete and sound. The success-focus fix is the standout improvement, and the TR81 repair demonstrates honest handling of a broken mutant. The eight new mutants close every gap the repair revealed, and the coverage claim is auditable.

No further test changes are required for T55.

**TR86 disagreement.** Predicted a survivor, kills two. The contract declares only `204`, but the suite's reason-word vocabulary still catches a catalogue sentence that names a cause. The disagreement records a falsified prediction; the instrument works.

**TR95 disagreement.** Expected `own`, reported `inherited`. The row kills `renders exactly one h1 and focuses it on arrival`, which is inside this task's suite. The harness classification appears to disagree with its own file attribution; the kill itself is real.

**FU-T42-1 flakiness observed.** During verification, one whole-suite run failed the success-focus case with focus on `<body>` instead of the heading. Running the same suite again produced 2238/2238 green. Running the T55 file in isolation also produced green. This is the load-sensitive cross-file flakiness the project already carries under FU-T42-1.

**Harness state note.** The background harness left production files mutated after its "completed" notification. The final run of the whole suite was performed after restoring all files with `git checkout --`; the baseline is now clean and green.

Final verification: **24/24** named suite, **2238/2238** whole suite, **18/18 regressions killed**, no survivors, no broken rows.

**Phase 11 complete.** No production code changed.
