<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T59 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T59 — Identical across token states |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-mutation-harness-rerun.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx` | **21 / 21 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2335 / 2335 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T59/artifacts/10-mutation-harness.py` | **20/20 regressions killed**, 1 canary killed (4 cases), **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim of a fully green 2335/2335 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. Phase 9 changed a **test instrument**: `outcomeOf` now records the paths actually POSTed to, and AC1 asserts each outcome's `sent` array is non-empty and identical across the three token states.

Two new harness rows close the resulting gaps:
- **TR-T59-20** renames the cited assertion in `verifyFailureShowsOneUniformMessage.test.tsx`, proving T59's citation is load-bearing.
- **TR-T59-21** stops the transport from recording posted paths, exposing the new `sent` comparison to the same vacuity T58 found twice.

Coverage moved from **20/20 to 21/21** targeted cases.

---

## Test review findings

### R1 — Phase 9 closed the endpoint-to-screen premise chain
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:103-113` adds `sent` to `Outcome`. `:263-273` includes `sent` in the JSON-serialised equivalence comparison and asserts each outcome has a non-empty `sent` array. The comment at `:105-111` explains the gap: AC3a pins the contract endpoint and AC4 scans the screen source, but nothing tied the screen to the endpoint.
· **Assessment:** The fix is precise. A screen posting to `/accounts/password-reset` instead of `/accounts/verify-email` would now fail AC1 even though the transport answers identically.
· **Recommendation:** None.

### R2 — TR-T59-20 defends the value of citation
· **Severity:** **Positive**
· **Evidence:** Phase 10 §1 notes TR-T59-20 renames the cited assertion in `verifyFailureShowsOneUniformMessage.test.tsx:470` and kills only the citation case.
· **Assessment:** A citation is only better than duplication if its breaking is detected. This row proves it.
· **Recommendation:** None.

### R3 — TR-T59-21 guards the new `sent` field against vacuity
· **Severity:** **Positive**
· **Evidence:** Phase 10 §1 notes TR-T59-21 makes the transport stop recording posted paths, so AC1 compares three identical empty `sent` arrays.
· **Assessment:** This is the same "presence of text is not presence of outcome" shape T58 found, but applied to a new field. The row is mirrored across both surfaces.
· **Recommendation:** None.

### R4 — The preflight caught a silently broken anchor
· **Severity:** **Positive**
· **Evidence:** Phase 10 §2 notes `TR-T59-8` anchored on `outcomeOf`'s return statement — the exact line Phase 9 edited to add `sent`. The preflight single-match assertion reported a 0-match before the run.
· **Assessment:** This validates the preflight's value beyond new rows. Any edit to a mutated file can invalidate an existing anchor.
· **Recommendation:** None.

### R5 — Canary reach is honestly reported as 4
· **Severity:** **Positive**
· **Evidence:** Phase 10 §3 notes the canary still answers every state with a `200`, killing both AC1 equivalences and both AC6 clock cases. It does not reach AC5, leak checks, or citations.
· **Assessment:** Honest breadth reporting. Phase 9 added a case but did not widen the canary, so the number did not move.
· **Recommendation:** None.

### R6 — Coverage is now 21/21
· **Severity:** **Positive**
· **Evidence:** Phase 10 reports 21 of 21 cases hold a targeted kill, up from 20/20 in Phase 7.
· **Assessment:** The two new rows (citation defence and `sent` vacuity) are the right additions for Phase 9's change.
· **Recommendation:** None.

### R7 — No production code changed
· **Severity:** **Positive**
· **Evidence:** Phase 10 §5 states production code is unchanged; `REVERT_PATHS` covers `frontend/src` and `contracts/api/auth.yaml`.
· **Assessment:** T59 remains a measurement task.
· **Recommendation:** None.

### R8 — The `sent` assertion does not duplicate AC7's endpoint citations
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:264-266` notes the existing suites pin which endpoint each screen calls "once, for their own scenario — cited in AC4 rather than re-driven here". The new `sent` assertion adds that the posted path is identical across the three token states.
· **Assessment:** The two claims are complementary: AC7 cites endpoint ownership from existing suites; AC1's `sent` asserts endpoint invariance across token states.
· **Recommendation:** None.

### R9 — The `sent` array is copied, not referenced
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:152` returns `sent: [...sent]`.
· **Assessment:** Prevents the three outcomes from sharing a reference to the same mutable array, which could have made the equivalence comparison meaningless.
· **Recommendation:** None.

### R10 — Gap ledger status

| Gap | Status |
|---|---|
| AC1 outcome-marker vacuity | **Closed** in Phase 7 |
| Leak-check measurement | **Closed** in Phase 7 (TR-T59-17/18) |
| Endpoint-to-screen premise chain | **Closed** in Phase 9 / verified in Phase 10 |
| Citation integrity | **Closed** in Phase 10 (TR-T59-20/21) |
| Coverage less than 21/21 | **Closed** |
| All other Phase 8 gaps | **Closed** |

---

## Verdict

Phase 10 verifies that Phase 9's addition of `sent` to the outcome struct is correct and guarded. The standout addition is TR-T59-20, which proves citations are worth more than duplication only if their breaking is detected. The preflight's catch of TR-T59-8's broken anchor is a strong process validation.

No further test changes are required for T59.

Final verification is clean: **21/21** named suite, **2335/2335** whole suite, **20/20 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 11 complete.** No production code changed.
