<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T56 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-mutation-harness-rerun.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/breachRejectionShowsServerMessageWithoutClientLookup.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2291 / 2291 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T56/artifacts/10-mutation-harness.py` | **12/12 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim of a fully green 2291/2291 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. Phase 9 had rewritten the `RegisterScreen` header to correct the stale "NOTHING BRANCHES ON THE RESPONSE" paragraph. Phase 10 added two harness rows and closed the remaining record-case gap.

### 1. TR131 closes the stale-header finding

**Target:** Restore the old *"NOTHING BRANCHES ON THE RESPONSE"* paragraph in `RegisterScreen.tsx`.

**Why it matters:** Phase 8 (I15) noted the paragraph was stale because T56's handler now reads the response. Phase 9 rewrote the header. TR131 proves the rewrite is load-bearing: if the old paragraph returns, AC10 fails.

### 2. TR132 closes the record-case gap

**Target:** Remove the `D-T55-2 discharged` note from the catalogue.

**Why it matters:** Phase 7 had classified two cases as unreachable by any production mutant. One was the rewritten header (now reachable via TR131). The other was the D-T55-2 discharge note in the catalogue. TR132 proves that record is also in a file a mutant can edit, so it too is measurable.

### 3. Coverage is now complete

**Claim:** 22 of 22 cases hold a targeted kill. No canary-only cases, no unmeasured cases.

---

## Test review findings

### R1 — Phase 9's header rewrite is load-bearing
· **Severity:** **Positive**
· **Evidence:** `RegisterScreen.tsx:59-77` now explains that the handler reads the response and why `response.ok` would break R2. TR131 restores the old paragraph and kills AC10.
· **Assessment:** The stale comment from Phase 8 I15 is fixed and now guarded by a mutant.
· **Recommendation:** None.

### R2 — AC10 now checks both screens, not one
· **Severity:** **Positive**
· **Evidence:** `breachRejectionShowsServerMessageWithoutClientLookup.test.tsx:358-389` reads both `RegisterScreen.tsx` and `ChangePasswordScreen.tsx` and asserts neither presents the old claim as current.
· **Assessment:** The original AC10 checked only `ChangePasswordScreen`, while `RegisterScreen` carried a worse version of the same falsehood. The widened scope is correct.
· **Recommendation:** None.

### R3 — TR132 proves the D-T55-2 discharge note is measurable
· **Severity:** **Positive**
· **Evidence:** `breachRejectionShowsServerMessageWithoutClientLookup.test.tsx:391-394` asserts the catalogue contains `D-T55-2 discharged`. TR132 removes that note and kills the case.
· **Assessment:** This closes the last "record-only" case. The lesson is that a case asserting on a source record is measurable if the record lives in a file a mutant can edit.
· **Recommendation:** None.

### R4 — Coverage is now 22/22 with no excuses
· **Severity:** **Positive**
· **Evidence:** Phase 10 reports 22 of 22 cases have a targeted kill. The two cases Phase 7 excused as record-only are now measured by TR131 and TR132.
· **Assessment:** The task no longer relies on "this case cannot be reached by a mutant" reasoning.
· **Recommendation:** None.

### R5 — Every Phase 7 row kept its outcome
· **Severity:** **Positive**
· **Evidence:** Phase 10 notes TR120–TR128 and TR130 all killed `own` again, unchanged by Phase 9's header rewrite.
· **Assessment:** The header rewrite (prose only) did not destabilise existing instruments.
· **Recommendation:** None.

### R6 — The canary is still load-bearing
· **Severity:** **Positive**
· **Evidence:** TR129 answers every request with 204 and kills 10 cases.
· **Assessment:** Every behavioural case fails when no failure state is reached.
· **Recommendation:** None.

### R7 — No disagreements or broken rows
· **Severity:** **Positive**
· **Evidence:** Phase 10 reports 0 disagreements and 0 broken.
· **Assessment:** Harness bookkeeping is clean.
· **Recommendation:** None.

### R8 — No production code changed in Phase 10
· **Severity:** **Positive**
· **Evidence:** `git status` shows only test file and artifact changes.
· **Assessment:** Phase 10 stayed within scope; the only production edit was Phase 9's header rewrite.
· **Recommendation:** None.

### R9 — The lesson about record cases is worth carrying
· **Severity:** **Observation**
· **Evidence:** Phase 10 §2 explicitly records the lesson: *"a case that asserts on a record is still measurable if the record lives in a file a mutant can edit."*
· **Assessment:** This is a narrow but useful process insight. It does not require any T56 change.
· **Recommendation:** None for T56; carry the lesson forward.

---

## Gap ledger status

| Gap | Status |
|---|---|
| Stale RegisterScreen header | **Closed** by Phase 9 rewrite + TR131 |
| Record-only D-T55-2 case | **Closed** by TR132 |
| Coverage less than 22/22 | **Closed** |
| All other Phase 8 gaps | **Closed** |

---

## Verdict

Phase 10 completes T56's test coverage. The two new rows (TR131, TR132) close the remaining gaps by proving that source-record assertions are measurable when the record lives in a mutable file. Every case now has a targeted kill, and the instrument set remained stable across the Phase 9 header rewrite.

The standout process lesson is that "unreachable by production mutant" was an overclaim for cases asserting on source comments — a mistake to avoid in future tasks.

No further test changes are required for T56.

Final verification is clean: **22/22** named suite, **2291/2291** whole suite, **12/12 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 11 complete.** No production code changed.
