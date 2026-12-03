<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T59 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T59 — Identical across token states |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx` | **20 / 20 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2334 / 2334 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T59/artifacts/07-mutation-harness.py` | **18/18 regressions killed**, 1 canary killed (4 cases), **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 7 claim of a fully green 2334/2334 baseline.

---

## Findings

### I1 — AC4 pins the strongest uniformity mechanism in the package
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:286-300` reads each screen's source with comments stripped, asserts `response.ok` is present, and forbids `response.status`, `error`, `error.type`, `error.title`, `error.detail`, `data`, `.json(`, and `classifyRejection`.
· **Assessment:** Both screens collapse three token states into one boolean. The scan makes that construction falsifiable rather than merely observed.
· **Recommendation:** None.

### I2 — The `canReadError` / `trigger` separation is well-designed
· **Severity:** **Positive**
· **Evidence:**
  - `identityErrorsIdenticalAcrossTokenStates.test.tsx:65-80` defines `Surface` with two separate fields: `canReadError` (contract opportunity) and `trigger` (how the test drives it).
  - `:82-101` sets `canReadError: false` for verify and `true` for reset; `trigger: 'mount'` for verify and `'submit'` for reset.
  - `:302-323` asserts the asymmetry against `auth.yaml`.
· **Assessment:** Separating the two prevents a harness row that flips `canReadError` from accidentally changing how the driver works. It also records that verify's indifference is enforced by the contract, while reset's is a screen decision.
· **Recommendation:** None.

### I3 — AC3 correctly reflects the contract asymmetry
· **Severity:** **Positive**
· **Evidence:**
  - AC3a (`:327-343`) asserts `/accounts/verify-email` declares exactly `204` and no `ProblemDetail` reference.
  - AC3b (`:345-363`) asserts `/accounts/password-reset` declares `204` and `400`, and the `ProblemDetail` enum has exactly two values naming no token state.
· **Assessment:** The absence of any failure response for verify-email is the entire defence there; AC3a makes that absence a failing condition if it changes.
· **Recommendation:** None.

### I4 — AC1 asserts identity and arrival in one case
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:245-269` asserts the three outcomes are identical **and** that each contains `surface.marker()` and `surface.action()`. The comment at `:255-261` explains why `failureMessage` (not heading) is the marker.
· **Assessment:** Applying T58's lesson from the start. The heading is shared with idle, so it would not distinguish failure from idle.
· **Recommendation:** None.

### I5 — The leak check is present on both surfaces
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:271-283` asserts neither surface renders the server's `detail` sentence or puts the state word in a style attribute.
· **Assessment:** This is the case closest to T58's AC9, but here it asserts the leak does **not** happen. Phase 7 §1 notes this check was missing in the first pass and TR-T59-17/18 were added to close it.
· **Recommendation:** None.

### I6 — The suite explicitly states there is no AC9 analogue
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:24-26`: "T59 HAS NO AC9 ANALOGUE — stated here because a reader arriving from T58 will look for one, and its absence is a structural fact, not an omission."
· **Assessment:** Clear documentation of the structural difference from T58. This prevents a reviewer from thinking a case is missing.
· **Recommendation:** None.

### I7 — AC2's fixture distinctness guard is strong
· **Severity:** **Positive**
· **Evidence:**
  - `:207-209` asserts the three states are named in order.
  - `:212-229` asserts three distinct sentences and statuses, each naming its own state and no other's.
  - `:231-241` pins the two surfaces and the `canReadError` / `trigger` asymmetry.
· **Assessment:** Comprehensive vacuity defence before any equivalence claim.
· **Recommendation:** None.

### I8 — AC5 asserts styling presence and sameness
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:366-387` asserts rendered styles are non-empty and includes a control proving the collector works.
· **Assessment:** Follows T58's correction. The screens compose `app/ui` primitives, so the rendered DOM is richly classed.
· **Recommendation:** None.

### I9 — AC6 includes a failing clock-at-zero control
· **Severity:** **Positive**
· **Evidence:** `identityErrorsIdenticalAcrossTokenStates.test.tsx:389-419` uses `vi.useFakeTimers()` and includes a `DeferredSentence` control that proves the assertion can fail.
· **Assessment:** The control is necessary because "text present at time 0" is unfalsifiable without it.
· **Recommendation:** None.

### I10 — AC7 and AC8 cite exact assertions
· **Severity:** **Positive**
· **Evidence:**
  - AC7 (`:421-438`) asserts exact strings from `verifyFailureShowsOneUniformMessage.test.tsx` and `passwordResetFailureUsesSameUniformMessage.test.tsx`.
  - AC8 (`:440-450`) asserts T58's boundary case contains `drives neither token-state surface, because those are T59`, and asserts T59's own `SURFACES` excludes the T58 endpoints.
· **Assessment:** Follows the T173 pattern. Dependencies are visible and break on rename.
· **Recommendation:** None.

### I11 — Phase 7 closed the central leak-check gap
· **Severity:** **Positive**
· **Evidence:** Phase 7 §1 notes the first pass scored 15/15 but left AC1's leak check unmeasured. TR-T59-17 and TR-T59-18 were added to make the screens branch on and render the problem document.
· **Assessment:** The gap was real and the fix targeted the right cases (equivalence, leak check, AC4 scan).
· **Recommendation:** None.

### I12 — BROKEN rows were treated as disagreements, not kills
· **Severity:** **Positive**
· **Evidence:** Phase 7 §2 documents the first leak-row attempt was `BROKEN` because `leakedDetail` was declared inside the settle callback scope. The harness reported `expected own, got BROKEN — DISAGREES`.
· **Assessment:** This is correct harness behaviour. A row that breaks the file measures nothing and must not be credited. The rewrite used `globalThis` to avoid scope issues.
· **Recommendation:** None.

### I13 — Two planning gaps were found and fixed during harness building
· **Severity:** **Positive**
· **Evidence:** Phase 7 §3 notes both contract rows (AC3a, AC3b) were initially missing, and AC7 had a verify citation but no reset citation.
· **Assessment:** Honest process recording. The contract rows are especially important because AC3a is T59's premise for verify-email.
· **Recommendation:** None.

### I14 — The canary honestly kills 4 cases
· **Severity:** **Positive**
· **Evidence:** Phase 7 §4 notes the canary answers every state with a `200`, killing both AC1 equivalences and both AC6 clock cases. It does not reach AC5 or leak checks, which are covered by targeted rows.
· **Assessment:** Reporting 4 rather than implying broader reach is the right approach. T58's canary killed 5 while three AC1 equivalences were untouched.
· **Recommendation:** None.

### I15 — Every anchor was read from its target
· **Severity:** **Positive**
· **Evidence:** Phase 7 §4 states the preflight asserted a single match for all 19 rows before the run.
· **Assessment:** Prevents the anchor-matching failures T58's TR-T58-17 experienced.
· **Recommendation:** None.

### I16 — No production code changed
· **Severity:** **Positive**
· **Evidence:** Phase 7 §7 states production code is unchanged; `REVERT_PATHS` covers `frontend/src` and `contracts/api/auth.yaml`.
· **Assessment:** T59 remains a measurement task.
· **Recommendation:** None.

---

## Summary

T59 is a well-executed test-only task. Its central achievement is making the "indistinguishable by construction" property — both screens read only `response.ok` — falsifiable through a source scan, while using behavioural equivalence and leak checks to confirm the Boolean collapse at runtime.

The design handles the contract asymmetry correctly: verify-email has no failure response at all, so its defence is the contract; password-reset has a `400 ProblemDetail`, so its defence is the screen's restraint. The `canReadError` / `trigger` separation prevents harness rows from accidentally breaking the driver.

Phase 7's honest gap-fixing is notable: the first pass missed the leak-check measurement, declared the fixing rows `BROKEN` when scoped wrong, and added missing contract and citation rows. The final result is 18/18 killed with no survivors, no broken rows, and no disagreements.

Final verification is clean: **20/20** named suite, **2334/2334** whole suite, **18/18 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 8 complete.** No code or contract changed.
