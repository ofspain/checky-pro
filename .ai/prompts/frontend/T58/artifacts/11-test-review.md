<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T58 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T58 — Identical across account states |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-mutation-harness-rerun.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | **23 / 23 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2314 / 2314 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T58/artifacts/10-mutation-harness.py` | **18/18 regressions killed**, 1 canary killed (8 cases), **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim of a fully green 2314/2314 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. Phase 9 changed a **test instrument**: AC1's equivalence cases now assert each of the five outcomes reached the surface's own outcome marker, not merely that the rendered text was non-empty.

The harness kill count did **not** move — 18/18 killed before and after. What moved was the **canary's reach**: TR-T58-11 now kills 8 cases (was 5), including AC1's three surface equivalences.

---

## Test review findings

### R1 — Phase 9 closed AC1's outcome-marker vacuity
· **Severity:** **Positive**
· **Evidence:** `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:253-271` now loops through `ACCOUNT_STATES` and asserts `outcomes[index].text` contains `surface.outcome(fixture)`. The comment at `:254-265` explains the first version asserted only `text.length > 20` and `shape.length > 3`, which passed under the canary because five idle forms are identical and non-empty.
· **Assessment:** The correction is precise and well-documented. It turns a non-emptiness assertion into an outcome-reached assertion.
· **Recommendation:** None.

### R2 — The same lesson had to be learned twice in one task
· **Severity:** **Observation**
· **Evidence:** Phase 7 fixed the identical vacuity in AC5 (`text.length > 20` passed on a form's own heading). Phase 10 fixed it in AC1. Phase 10 §3 records this explicitly.
· **Assessment:** This is a standing process lesson, not a T58-specific one: any assertion of the form *"the render is non-trivial"* is weaker than *"the render reached the outcome"*, and the two are easy to mistake. The suite now embodies the lesson in both places.
· **Recommendation:** None for T58; carry the rule forward.

### R3 — Every Phase 7 row kept its outcome
· **Severity:** **Positive**
· **Evidence:** Phase 10 reports TR-T58-1 through TR-T58-19 all killed `own` again.
· **Assessment:** The test-only change did not disturb the existing instrument set. This is the expected result when a fix strengthens assertions rather than changing test structure.
· **Recommendation:** None.

### R4 — Coverage remained 23/23 without new rows
· **Severity:** **Positive**
· **Evidence:** Phase 10 reports 23 of 23 cases hold a targeted kill, same as Phase 7.
· **Assessment:** The gap was not a missing row; it was a weak assertion in an existing row. Strengthening the assertion closed the gap without expanding the harness.
· **Recommendation:** None.

### R5 — Canary breadth is the signal, not kill count
· **Severity:** **Positive**
· **Evidence:** Phase 10 §2 notes the canary now kills 8 cases (was 5), while the regression kill count stayed 18/18.
· **Assessment:** This is a subtle but important point. A suite can be fully covered by targeted rows and still have a case that cannot tell whether anything happened. Only the canary reports it, and only if you read **which** cases it killed.
· **Recommendation:** None.

### R6 — No production code changed across the whole task
· **Severity:** **Positive**
· **Evidence:** Phase 10 §4 states production code is unchanged; the tree is clean.
· **Assessment:** T58 remains a measurement task. The Phase 9 change was purely to test assertions.
· **Recommendation:** None.

### R7 — The AC1 fix correctly applies to all three surfaces
· **Severity:** **Positive**
· **Evidence:** The `it.each` over non-reading surfaces and the separate register case both now assert outcome markers. For reset/request and resend-verification the marker is the acknowledged heading; for register it is the server's detail sentence (because register stays on the form).
· **Assessment:** The asymmetry between surfaces is preserved, and each surface's outcome marker is the right one for its behaviour.
· **Recommendation:** None.

### R8 — The new AC1 assertion does not duplicate the existing acknowledgement case
· **Severity:** **Positive**
· **Evidence:** The `it.each` equivalence case now asserts each of five states reaches the outcome, while the separate "both of those surfaces reached their ACKNOWLEDGEMENT" case asserts a 400 is acknowledged like a 200 and not treated as `unsent`.
· **Assessment:** The two cases are complementary: one asserts sameness-of-outcome across states, the other asserts the qualitative nature of the outcome.
· **Recommendation:** None.

### R9 — Gap ledger status

| Gap | Status |
|---|---|
| AC5 `text.length` vacuity | **Closed** in Phase 7 |
| AC1 `text.length` vacuity | **Closed** in Phase 9 / verified in Phase 10 |
| Mirror-surface blind spot | **Closed** in Phase 7 |
| Coverage less than 23/23 | **Closed** |
| All other Phase 8 gaps | **Closed** |

---

## Verdict

Phase 10 verifies that Phase 9's test-only strengthening of AC1 is correct and sufficient. The key lesson is that equivalence suites need outcome-reached assertions, not just non-emptiness or sameness assertions. The canary's expanded reach — now 8 cases — is the proof that the fix worked.

No further test changes are required for T58.

Final verification is clean: **23/23** named suite, **2314/2314** whole suite, **18/18 regressions killed** in the harness with no survivors, no broken rows, and no disagreements. The canary now kills 8 behavioural cases, confirming AC1's outcome-marker fix is load-bearing.

**Phase 11 complete.** No production code changed.
