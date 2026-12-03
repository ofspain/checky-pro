<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T59 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T59 — Identical across token states |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim from `spec/frontend/tasks.md:111`):**

> 59. **Identical across token states.** Bad, expired and already-used tokens render identical error copy and treatment. Verifies `identityErrorsIdenticalAcrossTokenStates`. Cites R30, L4.

---

## Findings

### 1 · Both screens are indistinguishable by construction, and that is the claim to make falsifiable
· **Issue:** `VerifyScreen` and `PasswordResetScreen` each consult only `response.ok`. They never read `status`, `error`, `data`, `detail`, or call `.json()`. The three token states therefore collapse into a single boolean before reaching any rendering decision.
· **Severity:** **Positive / High**
· **Evidence:**
  - `frontend/src/features/account/VerifyScreen.tsx:133-134`: `.then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), ...)`.
  - `frontend/src/features/account/PasswordResetScreen.tsx:81`: `.then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), ...)`.
  - Phase 1 §3's comment-stripped scan table shows exactly one `response.ok` hit and zero for every other response field.
· **Why it matters:** This is the strongest uniformity mechanism in the package, but "by construction" is only reassuring until someone adds an `error.title` read. The suite must pin the construction.
· **Recommended brief amendment:** AC4 becomes the central AC: a comment-stripped source scan proving each screen reads only `response.ok`, with a positive assertion that `response.ok` **is** present.

### 2 · AC4 should enumerate forbidden reads, not use a blanket scan
· **Issue:** OQ-T59-1 asks whether AC4 should forbid "anything but `response.ok`" generally or enumerate specific forbidden reads. A blanket scan risks failing on unrelated legitimate reads (e.g., importing a type, reading `response` for logging in a future task).
· **Severity:** **Medium**
· **Evidence:** T58's AC1b uses an enumerated forbidden list (`response.ok`, `.status`, `classifyRejection`, `data`) and killed its target row. A blanket scan would have been more fragile.
· **Why it matters:** The scan must be strong enough to catch a regression but precise enough that the next legitimate read does not force a widening that quietly loses the property.
· **Recommended brief amendment:**
  - Enumerate forbidden reads: `response.status`, `error`, `error.type`, `error.title`, `error.detail`, `data`, `.json(`, `classifyRejection`.
  - Add a positive assertion that `response.ok` appears in the source, so deleting the ok-branch fails the scan.

### 3 · The contract asymmetry must be reflected in AC3
· **Issue:** `POST /accounts/verify-email` declares only `204` and no problem schema. `POST /accounts/password-reset` declares `204` and `400` with a `ProblemDetail` enum of two non-token values. T59 cannot simply copy T58's "two codes" assertion.
· **Severity:** **High**
· **Evidence:**
  - `contracts/api/auth.yaml:68-69`: verify-email has only `'204': description: Email verified`.
  - `contracts/api/auth.yaml:121-132`: password-reset has `204` and `400` with `ProblemDetail`.
· **Why it matters:** The claim for verify-email is the **absence** of any failure response or problem schema. A future amendment adding a token-discriminating `400` would break T59's premise and must fail AC3 loudly.
· **Recommended brief amendment:** Split AC3 into two parts:
  - AC3a: `verify-email` declares exactly one response (`204`) and no reachable `ProblemDetail` schema.
  - AC3b: `password-reset` declares exactly `204` and `400`, and the `ProblemDetail` enum has exactly two values naming no token state.

### 4 · T59 has no AC9 analogue, and the suite must say so
· **Issue:** T58 had to record a deliberate "leak" on register because R17 requires rendering server detail. T59's surfaces never read detail, so there is no analogous design tension.
· **Severity:** **Positive / Observation**
· **Evidence:** Both screens render catalogue strings for failure; neither consults the response body.
· **Why it matters:** A reader comparing T58 and T59 might expect an AC9-style "this difference is by design" case. Explicitly stating there is none prevents confusion and documents the structural difference.
· **Recommended brief amendment:** Add a note in the suite header and a brief comment: "T59 has no AC9 because neither screen reads a response field that could carry token state."

### 5 · The three fixtures must differ in body content the screen ignores
· **Issue:** Since both screens read only `response.ok`, the body content cannot affect the outcome. AC2 requires three genuinely different fixtures, but if the screen ignores them, the difference is only visible to the test's distinctness guard.
· **Severity:** **Medium**
· **Evidence:** T58's fixtures differ in `detail` sentences naming each state. T59 should mirror that: three `ProblemDetail` bodies whose `detail` names `bad`, `expired`, and `used`.
· **Why it matters:** The vacuity defence needs three distinct inputs, and the inputs must represent what a hostile server could send. The screen's indifference is the property; the distinctness of inputs is the control.
· **Recommended brief amendment:** Define `TOKEN_STATES` as three `ProblemDetail`-shaped bodies with distinct `detail` strings, and assert each `detail` names its own state and no other's before any equivalence claim.

### 6 · AC1b outcome markers must be the failure copy, not non-emptiness
· **Issue:** T58 learned twice (AC5, then AC1) that "text is non-empty" passes on a form's own heading. The same risk exists here.
· **Severity:** **High**
· **Evidence:**
  - Verify failure renders `en.verify.heading + en.verify.failureMessage + en.verify.failureAction`.
  - Reset failure renders `en.passwordReset.heading + en.passwordReset.failureMessage + en.passwordReset.failureAction`.
· **Why it matters:** An idle verify or reset screen also has heading and form text. Asserting non-empty text would not distinguish idle from failure.
· **Recommended brief amendment:** AC1b asserts the rendered text contains the specific failure message and action for each surface, not merely `text.length > 0`.

### 7 · Existing suites must be cited, not re-run
· **Issue:** `verifyFailureShowsOneUniformMessage` and `passwordResetFailureUsesSameUniformMessage` already cover status-uniformity, tokenless arrivals, empty tokens, dead transports, and "renders the same whether or not a problem document was sent".
· **Severity:** **Medium**
· **Evidence:**
  - `verifyFailureShowsOneUniformMessage.test.tsx:188-204` iterates statuses `[400, 401, 403, 404, 409, 410, 429, 500, 503]` and asserts uniform failure.
  - `passwordResetFailureUsesSameUniformMessage.test.tsx` has the same status loop.
  - Both have tokenless and empty-token cases.
· **Why it matters:** T59's dimension is the three token states, not general status uniformity. Re-running status uniformity would duplicate ownership.
· **Recommended brief amendment:** AC7 cites exact assertions from both suites for status-uniformity, tokenless, and empty-token behaviour.

### 8 · T58's boundary must be cited by exact assertion
· **Issue:** OQ-T59-2 asks whether T59 cites T58's boundary or merely names it. The T173 pattern is to cite exact assertions.
· **Severity:** **Medium**
· **Evidence:** `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx:543-550` asserts the `SURFACES` array excludes `verify`, `reset`, and `register/sent`.
· **Why it matters:** A prose reference would silently break if T58 renamed its boundary case. Citing the exact assertion makes the dependency visible.
· **Recommended brief amendment:** AC8 reads T58's suite and asserts it contains the exact boundary assertions (e.g., `routes` does not contain `'verify'` or `'reset'`).

### 9 · Harness rows must be mirrored across both surfaces from the start
· **Issue:** T58's first harness pass left resend-verification riding on reset/request's reputation. T59 should not repeat this.
· **Severity:** **Medium**
· **Evidence:** Phase 7 §3 records that T58 added TR-T58-12 and TR-T58-13 as resend mirrors only after the first pass.
· **Why it matters:** Two surfaces need at least one row each for every shared AC. A row that edits only verify leaves reset unmeasured.
· **Recommended brief amendment:** Plan mirrored rows from the start:
  - TR-T59-1 / TR-T59-2: verify / reset settle handler reads the body/status and branches on token state → kills AC1/AC4.
  - TR-T59-3 / TR-T59-4: verify / reset defers failure behind a timer → kills AC6.
  - Plus contract and fixture rows.

### 10 · The canary should make every behavioural case fail by returning success
· **Issue:** The brief requires a canary whose breadth is read. A natural canary returns `response.ok = true` for every token state, so every failure-oriented case sees success instead.
· **Severity:** **Medium**
· **Evidence:** T58's canary (TR-T58-11) never submits the form. T59's screens submit automatically on verify and manually on reset; a "never submit" canary would not affect verify.
· **Why it matters:** Verify POSTs automatically on arrival, so the canary must control the response, not the submit action. Returning `ok = true` makes verify render success and reset render success after submit.
· **Recommended brief amendment:** The canary returns a 200/204 with `response.ok = true` for all three token states and asserts no failure copy is rendered.

### 11 · AC5 styling must assert presence and sameness
· **Issue:** Following T58's correction, asserting "no className/style" is vacuous. The screens compose `app/ui` primitives and produce richly classed DOM.
· **Severity:** **Medium**
· **Evidence:** T58's AC4 control proves the style collector sees class and inline style.
· **Why it matters:** Five (or three) empty style arrays are perfectly identical. The claim must be that rendered styling is non-empty and identical across states.
· **Recommended brief amendment:** AC5 collects class and style attributes from the rendered DOM for each state, asserts the arrays are non-empty, and asserts they are identical across the three states. Include a positive control.

### 12 · AC6 clock-at-zero needs a failing control
· **Issue:** Fake-timer assertions that check "text present at time 0" are unfalsifiable unless a control proves they can fail.
· **Severity:** **Medium**
· **Evidence:** T58's AC5 control uses a `DeferredSentence` component that renders only after `setTimeout`.
· **Why it matters:** Without a control, the fake clock could be broken or not installed and every case would still pass.
· **Recommended brief amendment:** AC6 includes a `DeferredSentence` control identical to T58's, asserting the sentence is empty at time 0 and present after advancing timers.

### 13 · No production change is expected
· **Issue:** The brief states no production code change is expected. Any non-uniformity found is a finding.
· **Severity:** **Positive / Process**
· **Evidence:** Phase 1 §3 measured that both screens already satisfy the property by construction.
· **Why it matters:** The design challenge must lock the measurement-only stance.
· **Recommended brief amendment:** Add a locked decision: "T59 is a measurement task. Any non-uniformity is reported as a finding; production code is changed only under explicit owner approval."

### 14 · The suite name is free and should use the spec's name
· **Issue:** Unlike T58, `identityErrorsIdenticalAcrossTokenStates` is not already taken.
· **Severity:** **Low**
· **Evidence:** Phase 1 notes the name is free; Phase 2 proposes `frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx`.
· **Why it matters:** Using the spec's name keeps the package map unambiguous.
· **Recommended brief amendment:** Keep the proposed file name.

### 15 · Verify's automatic POST vs reset's manual submit affects test helpers
· **Severity:** **Positive / Observation**
· **Evidence:** Verify POSTs on mount when a token is present; reset POSTs on form submit.
· **Assessment:** The test helper for verify can simply arrive with a token. The helper for reset must type a password and click submit. The asymmetry must be handled in the suite but does not change the claim.
· **Recommendation:** Document this in the suite header and keep the two helpers separate.

---

## Summary

T59's design challenge is simpler than T58's in one respect — there is no deliberate leak to document — and more subtle in another: the screens are uniform because they read **nothing but a boolean**. The suite's job is to make that construction falsifiable.

The hardest decisions to lock before implementation are:

1. **AC4's scan shape** (finding 2): enumerate forbidden reads plus a positive `response.ok` assertion.
2. **AC3's contract asymmetry** (finding 3): verify-email's absence of any failure response is the whole claim; password-reset follows T58's enum pin.
3. **AC1b outcome markers** (finding 6): assert the specific failure copy, not non-emptiness.
4. **Fixture distinctness** (finding 5): three `ProblemDetail` bodies whose `detail` names each token state, all ignored by the screen.
5. **Mirrored harness rows** (finding 9): plan rows for both verify and reset from the start.
6. **Canary design** (finding 10): return `response.ok = true` so every failure-oriented behavioural case sees success.

If these are frozen, T59 should be a straightforward measurement task with no production changes.

**Phase 3 complete.** No production or test code changed.
