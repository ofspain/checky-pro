<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T58 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T58 — Identical across account states |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | **23 / 23 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2314 / 2314 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T58/artifacts/07-mutation-harness.py` | **18/18 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 7 claim of a fully green 2314/2314 baseline.

---

## Findings

### I1 — The suite name collision is resolved honestly
· **Severity:** **Positive**
· **Evidence:** The suite is named `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx`. Its header notes that `identityErrorsIndistinguishableAcrossAccountStates` is T29's file and that `package.md` §8 maps the same name to both tasks. The frozen brief records this as a spec finding.
· **Assessment:** The right trade. Two files answering to one verification name would have made ownership ambiguous. Naming T58's suite distinctly and recording the spec ambiguity is cleaner than editing `spec/`.
· **Recommendation:** None.

### I2 — The three-surface asymmetry is the suite's spine, and AC9 makes it explicit
· **Severity:** **Positive**
· **Evidence:**
  - `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:29-46` documents that reset/request and resend-verification are uniform by not looking, while register reads the response.
  - AC1 compares full outcome for the two non-reading surfaces and non-text observables for register.
  - AC9 asserts register renders a state-carrying `detail` verbatim as a passing case.
· **Assessment:** This is the most important design decision in the task. The naive reading of "identical across account states" would require register to show identical text too, but R17 (server's message as returned) and the contract-as-trust-boundary decision make that impossible and undesirable. Writing AC9 as a passing case documents the decision and makes any future reversal break a test.
· **Recommendation:** None.

### I3 — Out-of-contract fixtures are correctly labelled
· **Severity:** **Positive**
· **Evidence:** `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:61-66` states the five 400 responses are "OUT-OF-CONTRACT ON PURPOSE" and represent what a misbehaving server or proxy might send. AC3 separately pins the contract.
· **Assessment:** This separates the behavioural claim (AC1) from the contract claim (AC3). Defence in depth without conflation.
· **Recommendation:** None.

### I4 — AC5's original vacuity was caught and fixed
· **Severity:** **Positive**
· **Evidence:** Phase 7 §2 records that the first AC5 asserted `outcome.text.length > 20`, which passed on the form's own heading and labels whether or not the outcome arrived. The fixed version uses each surface's own outcome marker.
· **Assessment:** T41's "sameness is not correctness" lesson has a sibling: "presence of text is not presence of the outcome". The fix is solid.
· **Recommendation:** None.

### I5 — The mirror-surface blind spot was closed
· **Severity:** **Positive**
· **Evidence:** Phase 7 §3 notes that early rows aimed at reset/request left resend-verification unmeasured. TR-T58-12 and TR-T58-13 add direct mirrors; TR-T58-14 covers register's redirect target; TR-T58-15/16 protect the `SURFACES` array; TR-T58-17/18/19 cover contract and record cases.
· **Assessment:** A suite over three surfaces needs rows on more than one of them. The second pass correctly widened coverage.
· **Recommendation:** None.

### I6 — TR-T58-17's four failed attempts are recorded as process learning
· **Severity:** **Positive**
· **Evidence:** Phase 7 §4 documents the failed attempts: double anchor match on identical responses blocks, guessed indentation, corrupted string literal, and folded YAML block scalar.
· **Assessment:** Honest process recording. The lesson — derive anchors from the file, never type from memory — is generally applicable.
· **Recommendation:** None.

### I7 — AC4 asserts presence and sameness, not absence
· **Severity:** **Positive**
· **Evidence:** `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:366-399` asserts rendered styles are non-empty and identical across states, with a control proving the collector sees class and inline style.
· **Assessment:** Avoids the T29 AC4 vacuity where five empty style arrays looked identical. The screens compose `app/ui` primitives which carry styling, so the rendered DOM is richly classed.
· **Recommendation:** None.

### I8 — AC6 pins the ADMIN carve-out as inert, not merely absent
· **Severity:** **Positive**
· **Evidence:**
  - The test asserts `pwa/navigationDenylist.ts` names `/admin`.
  - It asserts `app/routes.tsx` lists `'admin'` under `AUTHENTICATED_ROUTE_PATHS` but has no `path: 'admin'` element.
  - It walks production source and asserts no file except the denylist mentions `/admin/`.
· **Assessment:** More precise than "no admin surface exists". The carve-out is pre-declared but inert, which is the correct reading of L4/D-033.
· **Recommendation:** None.

### I9 — AC7 and AC8 correctly cite T29 and exclude T59
· **Severity:** **Positive**
· **Evidence:**
  - AC7 asserts T29's file contains exact assertions for callback equivalence, state-word scan, and timer scan.
  - AC8 asserts the `SURFACES` array excludes `verify`, `reset`, and `register/sent`.
· **Assessment:** Follows the T173 pattern. T58 owns the public-form behavioural gap; T29 owns tree-wide scans and callback; T59 owns token states.
· **Recommendation:** None.

### I10 — AC2's distinctness guard is stronger than T29's
· **Severity:** **Positive**
· **Evidence:**
  - AC2 asserts the five states are named in order.
  - It asserts five distinct sentences.
  - It asserts each sentence names its own state and no other state's.
  - It has a cross-suite control that reads T29's `ACCOUNT_STATES` and ensures the states match.
  - It pins the three surfaces and the single reading surface.
· **Assessment:** Comprehensive vacuity defence. The cross-suite control is particularly valuable for preventing drift between T29 and T58.
· **Recommendation:** None.

### I11 — AC1b source scans strip comments and forbid response reads
· **Severity:** **Positive**
· **Evidence:** `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:302-325` reads both non-reading screens' source, strips comments, and asserts the settle handler is zero-argument and does not read `response.ok`, `.status`, `classifyRejection`, or `data`.
· **Assessment:** Correctly applies T56's lesson that scans must read code, not prose. The forbidden patterns are narrowly chosen.
· **Recommendation:** None.

### I12 — AC3 has both lower and upper bounds
· **Severity:** **Positive**
· **Evidence:**
  - The test asserts `/accounts` has codes `['202', '400']`, and the other two endpoints have `['200']`.
  - It asserts the extracted code count is greater than one for `/accounts` (lower bound).
  - It asserts no endpoint declares `423`.
  - It asserts the `ProblemDetail` enum has exactly two types and neither contains a state name.
· **Assessment:** Upper and lower bounds prevent a regex that matches nothing from reporting clean.
· **Recommendation:** None.

### I13 — The AC9 "leak exists on purpose" case is unusual but honest
· **Severity:** **Observation**
· **Evidence:** `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:530-553` asserts register renders a state-carrying detail verbatim, and the comment explains this is the owner decision made executable.
· **Assessment:** This is the correct way to pin a decision that would otherwise live only in artifacts. It does mean T58's headline claim is nuanced: register is not identical in rendered text across states, but it is identical in all other observables and the text difference is a deliberate R17 consequence.
· **Recommendation:** None for T58; future readers should understand AC9 before claiming T58 is "about identical copy".

### I14 — No production code changed
· **Severity:** **Positive**
· **Evidence:** Phase 7 §6 states production code is unchanged; `REVERT_PATHS` covers `frontend/src` and `contracts/api/auth.yaml` because three rows mutate the contract.
· **Assessment:** T58 is a measurement task, as specified. The contract mutations are harness-only.
· **Recommendation:** None.

### I15 — The canary targets the acknowledgement path
· **Severity:** **Positive**
· **Evidence:** Phase 7 reports one canary (`TR-T58-11`) and no survivors. The canary makes every behavioural case fail by answering with a response that would distinguish states if read.
· **Assessment:** A single canary that kills the whole behavioural column is the right shape for an equivalence suite.
· **Recommendation:** None.

---

## Summary

T58 is a well-executed test-only task. Its central achievement is making the nuanced owner decision — that register renders server detail verbatim under R17, while the other two public forms ignore the response entirely — executable and pinned. The suite avoids duplication with T29 by citation, bounds every scan above and below, and closes the mirror-surface and clock-at-zero vacuities that the first harness pass revealed.

The standout process lesson is that a passing case can assert a deliberate "leak" exists, turning a design decision into a testable signal rather than leaving it as prose. The second lesson is that equivalence suites need presence-of-outcome assertions, not just sameness assertions.

Final verification is clean: **23/23** named suite, **2314/2314** whole suite, **18/18 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 8 complete.** No code or contract changed.
