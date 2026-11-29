<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T54 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T54 — Reset failure is uniform |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | **48 / 48 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2213 / 2213 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T54/artifacts/10-mutation-harness.py` | **10/10 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **1 disagreement** (TR71 attribution) |

The whole-suite result matches the Phase 10 claim of a fully green 2213/2213 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. It added assertions and three new mutants.

### 1. F6 — positive anchors for two vacuous cases

**Change:** The "names no reason" case and the "token never rendered" case now first assert that the failure message is present, before asserting what is absent.

**Why it matters:** TR74 replaces the failure state with the form. A form contains no reason words and no token, so the two absence-only cases passed on a screen that was never in the failure state. The positive anchor ensures they actually look at the failure state.

**Proof:** TR74's kill count went from 18 (Phase 7) to 20 (Phase 10), and the two new kills are exactly those two cases.

### 2. Three new mutants close the Phase 8 gaps

| Row | What it tests | Kills | Notes |
|---|---|---|---|
| **TR75** | Delays one failure origin | 5, across 3 files | AC7 is now held both structurally (tree-wide timer scan) and behaviourally (the delayed origin is still mid-flight after `settle()`) |
| **TR76** | Empty token counts as present | 1 | The empty-token case is now load-bearing; the `sent` assertion remains unmeasured for the reason noted in §4 |
| **TR77** | Failure offers a `<button>` | 1 | AC9's button half is now measured |

### 3. TR75 closes F2 at both levels

Phase 7 noted AC7's instrument lived entirely outside this task. TR75 shows that was only half true:
- **Inside T54:** 3 cases fail because `settle()` awaits only two microtasks, so a 50ms timer has not fired.
- **Outside T54:** 2 cases fail in the tree-wide timer scan.

So AC7 is held structurally tree-wide and behaviourally within the task.

### 4. FU-T42-1 reproduced and caught

The first Phase 10 run reported 4/10 killed, 6 broken, 6 disagreements due to load-sensitive flakiness (different numbers of tests failing to load on each mutant). The harness correctly scored these as `BROKEN` rather than killed, and the re-run was clean.

---

## Test review findings

### R1 — The positive-anchor fix is the most important change
· **Severity:** **Positive**
· **Evidence:** `passwordResetFailureUsesSameUniformMessage.test.tsx:320-321` and `:395-396` now assert `failureMessage` is present before checking absences. TR74's kill count rose from 18 to 20.
· **Assessment:** This is D-T54-3 applied correctly: absence and sameness both need a positive anchor. The two cases are now genuinely load-bearing.
· **Recommendation:** None.

### R2 — TR75 makes AC7 load-bearing inside the task
· **Severity:** **Positive**
· **Evidence:** TR75 adds a 50ms timer to one failure origin and kills 5 cases across 3 files.
· **Assessment:** Phase 7 correctly identified the gap, and Phase 10 closes it at both the structural level (timer scan) and the behavioural level (visible delay).
· **Recommendation:** None.

### R3 — TR76 isolates the empty-token rendering claim
· **Severity:** **Positive**
· **Evidence:** TR76 makes `?token=` render the form instead of the failure, killing exactly `renders the uniform failure for an EMPTY token`.
· **Assessment:** The case now asserts the empty-token branch equals the missing-token branch. The Phase 10 notes honestly record that the `sent` half of the case remains unmeasured because a one-line mutant cannot both submit an empty token and keep the failure state.
· **Recommendation:** None.

### R4 — TR77 closes AC9's button half
· **Severity:** **Positive**
· **Evidence:** TR77 adds a `<button>` to the failure state and kills `offers NO action on the failure`.
· **Assessment:** The case already asserted no button, but now a mutant proves that assertion fires.
· **Recommendation:** None.

### R5 — The canary is now fully broad
· **Severity:** **Positive**
· **Evidence:** TR74 kills 20 of 24 cases; the 4 survivors are the source scan, the two pure controls, and the guard.
· **Assessment:** Every rendering case dies when the failure branch is replaced by the form. This is a strong canary.
· **Recommendation:** None.

### R6 — Existing mutants still kill as before
· **Severity:** **Positive**
· **Evidence:** TR67–TR73 were re-run and still kill.
· **Assessment:** The Phase 10 changes did not weaken existing instruments.
· **Recommendation:** None.

### R7 — No production code changed
· **Severity:** **Positive**
· **Evidence:** `git status` shows only test file changes.
· **Assessment:** Phase 10 stayed within scope.
· **Recommendation:** None.

### R8 — FU-T42-1 was handled correctly
· **Severity:** **Positive**
· **Evidence:** The first run produced 6 `BROKEN` rows with inconsistent "never ran" counts; the harness scored them as broken rather than killed, and the re-run was clean.
· **Assessment:** The guard against scoring broken mutants as killed worked as intended.
· **Recommendation:** None.

---

## Gap ledger status

| Phase 8 gap | Status |
|---|---|
| I8 — AC7/AC8 controls not load-bearing | **Closed** by TR75 |
| I10 — canary too narrow | **Closed** by broader TR74 and positive anchors |
| I10-related — two cases survived canary | **Closed** by F6 positive anchors |
| I11 — empty-token case no mutant | **Closed** by TR76 (rendering half) |
| I12 — AC9 button half unmeasured | **Closed** by TR77 |
| I13 — only one loop row has mutant | **Observation retained** — intentional |

The remaining honest limits are:
- TR76 cannot measure the `sent` half of the empty-token case with a one-line mutant.
- Only one status-loop row has a dedicated mutant (TR69); the other eight rely on the separate `it` structure.

---

## Verdict

Phase 10's test changes are complete and sound. The positive-anchor fix is the standout improvement, turning two vacuous absence cases into real measurements. The three new mutants close the Phase 8 gaps honestly, and the canary now kills every rendering case.

No further test changes are required for T54.

Final verification is clean: **48/48** in the affected suites, **2213/2213** in the whole suite, and **10/10 regressions killed** in the harness with no survivors and no broken rows.

**TR71 disagreement.** The token-rendering mutant kills the intended cases in T54 and also cases in `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` (T53's suite), because a token on screen breaks every text comparison that asserts the failure copy. The harness classifies it as `inherited` because the kills span task boundaries, but the instrument is working as intended.

**Phase 11 complete.** No production code changed.
