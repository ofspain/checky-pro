<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). Draft: harness pending. -->

# frontend · T54 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T54 — Reset failure is uniform |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | **48 / 48 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2213 / 2213 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T54/artifacts/07-mutation-harness.py` | **7/7 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **2 disagreements** (TR70, TR71 attribution) |

The whole-suite result matches the Phase 7 claim of a fully green 2213/2213 baseline.

---

## Findings

### I1 — T54 is test-only, as the design decided
· **Severity:** **Positive**
· **Evidence:** No new production file was created. `PasswordResetScreen.tsx` remains unchanged; no `TextLink` was added to the failure state.
· **Assessment:** Confirmed. OQ-T54-1 = "no action" kept the task test-only.
· **Recommendation:** None.

### I2 — T53's duplicated case was retargeted, not deleted
· **Severity:** **Positive**
· **Evidence:** `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx:514-530` now contains an attribution pin that reads `passwordResetFailureUsesSameUniformMessage.test.tsx` and asserts it still contains `renders the uniform failure for every status`.
· **Assessment:** Confirmed. TR73 renames the owning case and kills exactly this pin, so the retargeting is executable rather than decorative.
· **Recommendation:** None.

### I3 — The status loop is nine independent measurements
· **Severity:** **Positive**
· **Evidence:** TR69 changes what one status (429) renders and kills only the `429` row; the other eight stay green.
· **Assessment:** Confirmed. The loop is not one assertion written nine times.
· **Recommendation:** None.

### I4 — The cross-origin comparison is guarded against vacuity
· **Severity:** **Positive**
· **Evidence:** `passwordResetFailureUsesSameUniformMessage.test.tsx:260-296` compares `innerHTML`, `document.activeElement.tagName`, and live-region text across rejected-token, tokenless, and dropped-connection origins. It also asserts the baseline contains the failure message and is non-empty.
· **Assessment:** Confirmed. TR70 skips focus on the tokenless origin and kills only this case, while all text assertions stay green — proving AC4 specifically.
· **Recommendation:** None.

### I5 — The problem-document guard catches the needle-in-haystack mistake
· **Severity:** **Positive**
· **Evidence:** TR68 changes the catalogue sentence to include `expired` and kills three cases: the no-reason case, the problem-document case, and the guard that asserts no reason word is part of the screen's own copy.
· **Assessment:** Confirmed. Without the guard, the failure would have looked like a server-document leak. The guard tells the reader exactly what happened.
· **Recommendation:** None.

### I6 — The no-action decision is load-bearing
· **Severity:** **Positive**
· **Evidence:** `passwordResetFailureUsesSameUniformMessage.test.tsx:346-360` asserts no `<a>` or `<button>` in the failure state for any origin. TR72 adds a `TextLink` and kills this case.
· **Assessment:** Confirmed. OQ-T54-1 is held by a real case, not just prose.
· **Recommendation:** None.

### I7 — Token-non-rendering is broad
· **Severity:** **Positive**
· **Evidence:** TR71 renders the token in the failure state and kills 15 cases, including every text-comparison case.
· **Assessment:** Confirmed. The token is a credential and must not appear anywhere; the breadth of the kill is appropriate.
· **Recommendation:** None.

### I8 — Provenance is held at both ends
· **Severity:** **Positive**
· **Evidence:** `passwordResetFailureUsesSameUniformMessage.test.tsx:366-376` asserts the failure message is read via `t('passwordReset.failureMessage')` and the literal English does not appear in source. TR67 hardcodes the copy and kills both this case and T53's provenance case.
· **Assessment:** Confirmed. Both ends are necessary; the two suites scanning the same screen is expected, not duplication.
· **Recommendation:** None.

### I9 — The canary is broad
· **Severity:** **Positive**
· **Evidence:** TR74 blanks the failure branch and kills 18 of 24 cases; the 6 survivors are source scans, controls, and guards that do not render.
· **Assessment:** Confirmed. This is a strong canary: if the failure branch stops rendering, almost every behavioural case fails.
· **Recommendation:** None.

### I10 — AC7 has no task-specific row
· **Severity:** **Minor**
· **Evidence:** "No artificial delay on any failure path" is inherited from the tree-wide timer scan. No T54 mutant adds a `setTimeout` to a failure origin.
· **Assessment:** Phase 7 F2 correctly identifies this gap. The timer scan is a real backstop, but a task-specific row would make AC7 load-bearing here.
· **Recommendation:** Optional Phase 10: add a mutant that delays one failure origin.

### I11 — The empty-token case has no dedicated mutant
· **Severity:** **Minor**
· **Evidence:** `passwordResetFailureUsesSameUniformMessage.test.tsx:190-199` asserts `?token=` sends nothing, but no mutant makes the screen submit an empty token.
· **Assessment:** Phase 7 F3 correctly identifies this gap. TR74 kills it only because the whole failure branch is blanked, not because the request path is wrong.
· **Recommendation:** Optional Phase 10: add a mutant that submits with an empty token.

### I12 — AC9's `<button>` half is unmeasured
· **Severity:** **Minor**
· **Evidence:** `passwordResetFailureUsesSameUniformMessage.test.tsx:354` asserts no `<button>` in the failure state, but TR72 only adds a `<TextLink>` (an `<a>`).
· **Assessment:** Phase 7 F4 correctly identifies this gap. The assertion is direct, but no mutant proves it fires for a button.
· **Recommendation:** Optional Phase 10: add a mutant that adds a `<button>` to the failure state.

### I13 — Only one loop row has a dedicated mutant
· **Severity:** **Observation**
· **Evidence:** TR69 mutates 429 only. The other eight statuses have no dedicated mutants.
· **Assessment:** Phase 7 F5 states this is intentional: additional mutants would measure the loop's `for`, not the screen. Each row is a separate `it` that fails independently, which is sufficient.
· **Recommendation:** None.

---

## Summary

T54 is a well-executed test-only task. The new suite correctly owns the uniformity proof for password-reset failures, and T53's duplicated case was retargeted to an executable attribution pin. The key mutants (TR69, TR70, TR72, TR74) are load-bearing and kill exactly what they should. The problem-document guard and the no-action case are particularly well-designed.

Minor gaps remain for Phase 10: a task-specific delay mutant, an empty-token-submit mutant, and a failure-button mutant. None of these block correctness; they would make already-asserted claims load-bearing in the harness.

Final verification is clean: **48/48** in the affected suites, **2213/2213** in the whole suite, and **7/7 regressions killed** in the harness with no survivors and no broken rows.

**TR70 and TR71 disagreements.** Both mutants are real and correct, but they each killed cases in `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` (T53's suite) as well as in T54's suite:
- **TR70** changes focus behaviour on the tokenless origin. The cross-origin equality case in T54 fails, and T53's tokenless-arrival case also fails because the failure no longer renders identically.
- **TR71** renders the token on screen. Every text comparison in both T53 and T54 that asserts the failure copy fails, which is exactly the breadth a credential leak should produce.

The harness classifies them as `inherited` because the kills span task boundaries, but the instruments are working as intended.

**Phase 8 complete.** No code or contract changed.
