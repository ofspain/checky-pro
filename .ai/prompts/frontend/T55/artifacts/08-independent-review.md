<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T55 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/changePasswordRequiresCurrentPassword.test.tsx` | **24 / 24 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2238 / 2238 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T55/artifacts/07-mutation-harness.py` | **10/10 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **1 disagreement** (TR86) |

The whole-suite result matches the Phase 7 claim of a fully green 2238/2238 baseline.

---

## Findings

### I1 — The contract gap is real and the implementation does not pretend otherwise
· **Severity:** **Positive**
· **Evidence:**
  - `contracts/api/auth.yaml:114-127` declares only `204` for `POST /accounts/me/password`.
  - `libs/ts/api-client/src/generated/auth.ts:782-790` reflects only that `204` response.
  - `ChangePasswordScreen.tsx:21-26` documents why the failure copy is generic: the screen cannot read the problem type the server distinguishes.
  - `changePasswordRequiresCurrentPassword.test.tsx:271-347` asserts uniform generic failure across four origins and uses a reason-word vocabulary with a positive anchor.
· **Assessment:** The Phase 3 challenge correctly identified that AC7 (specific mismatch copy) was untestable against the generated client. The implementation chose the honest path: generic failure, carried open question OQ-T53-5 to task 56/57.
· **Recommendation:** None.

### I2 — `tabSession.ts` earns its module-level state
· **Severity:** **Positive**
· **Evidence:**
  - `tabSession.ts:8-16` explains why a module-level `let` is required: a boundary per screen mount would violate L18/R21.
  - It is lazily created (`tabSession.ts:17-18`) and reset on sign-out (`tabSession.ts:55-58`).
  - The navigate function is held by indirection and refreshed on every call (`tabSession.ts:20-26`).
· **Assessment:** This is the second justified module-level mutable state in the bundle, after `accessToken.ts`. The design avoids a per-mount boundary, avoids importing the router to prevent a cycle, and allows sign-out to drop the boundary.
· **Recommendation:** None.

### I3 — AC1's gate half is load-bearing
· **Severity:** **Positive**
· **Evidence:** `changePasswordRequiresCurrentPassword.test.tsx:184-194` asserts that a tokenless arrival redirects to sign-in. Phase 7 added **TR90** to kill this case by making the gate admit tokenless visitors.
· **Assessment:** The test correctly pairs the signed-in and signed-out arrivals; neither is meaningful without the other.
· **Recommendation:** None.

### I4 — AC11's control is load-bearing
· **Severity:** **Positive**
· **Evidence:** `changePasswordRequiresCurrentPassword.test.tsx:469-477` asserts that `resetTabSessionBoundary()` allows a new boundary to be created. Phase 7 added **TR91** to kill this control by keeping the boundary across reset.
· **Assessment:** Without this control, the identity assertion in `:459-467` would pass on a frozen singleton rather than measuring the design.
· **Recommendation:** None.

### I5 — The bearer assertion is isolated and real
· **Severity:** **Positive**
· **Evidence:** `changePasswordRequiresCurrentPassword.test.tsx:228-236` asserts the `Authorization: Bearer <token>` header. Phase 7's **TR81** swaps `createAuthApi` for `createPublicAuthApi` and kills only this case.
· **Assessment:** This is the correct isolation of AC4. The request-shape case stays green because the public client sends the same path and body.
· **Recommendation:** None.

### I6 — Boundary identity is measured structurally
· **Severity:** **Positive**
· **Evidence:** `changePasswordRequiresCurrentPassword.test.tsx:459-467` asserts two calls return the same boundary object. Phase 7's **TR85** builds a new boundary per call and kills only this case.
· **Assessment:** Since `renew()` always rejects today, structural identity is the only observable proof of one-per-tab. The test acknowledges this honestly.
· **Recommendation:** None.

### I7 — The canary is strong and correctly scored
· **Severity:** **Positive**
· **Evidence:** Phase 7's **TR89** blanks the screen and kills 18 of 22 named cases. The four survivors are source scans or the pure boundary identity/control cases.
· **Assessment:** Every rendering case fails when the screen renders nothing. The positive-anchor pattern prevents absence-only cases from surviving, as noted in T54.
· **Recommendation:** None.

### I8 — TR86's survivor prediction was falsified, and the self-review records it honestly
· **Severity:** **Positive**
· **Evidence:** Phase 5 declared TR86 a survivor because the contract declares only `204`. Phase 7 found it killed two cases: the reason-word case and its control.
· **Assessment:** The self-review correctly explains that the contract gap is about the *generated client's typed access*, not about whether a reason-word vocabulary can catch a catalogue change. The suite is stronger than the plan claimed.
· **Recommendation:** None.

### I9 — Focus behaviour is well-reasoned
· **Severity:** **Positive**
· **Evidence:** `ChangePasswordScreen.tsx:39-45` focuses the heading on arrival and success, but not on failure or submitting. `changePasswordRequiresCurrentPassword.test.tsx:421-455` tests both the success focus move and the failure focus preservation.
· **Assessment:** The asymmetry is justified: success replaces the form, failure keeps it. The test for failure focus is honest — it starts focus in the field before submitting.
· **Recommendation:** None.

### I10 — The empty-current-password guard is a guard, not validation
· **Severity:** **Positive**
· **Evidence:** `ChangePasswordScreen.tsx:47-54` returns early with `failure` status when `currentPassword === ''`, without sending a request. `changePasswordRequiresCurrentPassword.test.tsx:240-258` pairs this with a control that confirms the normal journey does send.
· **Assessment:** Correctly implements R16's "require" as a client-side gate that avoids a server round-trip.
· **Recommendation:** None.

### I11 — `parseAs: 'stream'` is present and the body is not read
· **Severity:** **Positive**
· **Evidence:** `ChangePasswordScreen.tsx:57` uses `parseAs: 'stream'`. `changePasswordRequiresCurrentPassword.test.tsx:399-409` scans for this and asserts no `.data` read.
· **Assessment:** Follows T175's pattern and avoids the generated client rejecting a non-conforming 204 body.
· **Recommendation:** None.

### I12 — Neither password reaches storage, URL, or DOM
· **Severity:** **Positive**
· **Evidence:** `changePasswordRequiresCurrentPassword.test.tsx:361-396` checks storage (with a spy control), decoded URL, and rendered `innerHTML`.
· **Assessment:** The storage check uses a prototype spy with a control, fixing T42's vacuous instance-spy problem. The URL check decodes first, fixing T53's miss.
· **Recommendation:** None.

### I13 — Rate-limit notice is still unwired for authenticated calls
· **Severity:** **Observation**
· **Evidence:** `ChangePasswordScreen.tsx:56` calls `createAuthApi(tabSessionBoundary(navigate))` with no `rateLimit` argument. `mountShell.tsx` does not mount `RateLimitNotice`. Phase 7 carries OQ-T55-5.
· **Assessment:** This is a deliberate open question, not a defect in T55. The first authenticated screen does not automatically own app-wide notice wiring.
· **Recommendation:** Carry OQ-T55-5 forward.

### I14 — FU-T43-2 remains open
· **Severity:** **Observation**
· **Evidence:** `changePasswordRequiresCurrentPassword.test.tsx:65-66` notes this is the sixth copy of the typed transport helper in `features/account/`.
· **Assessment:** This is a project-level refactoring debt, not a T55-specific issue. The helper now records `Authorization`, which is new.
· **Recommendation:** None for T55.

### I15 — Harness expectation-table bug was fixed
· **Severity:** **Positive**
· **Evidence:** Phase 7 found that an unknown expectation label fell through to "as expected". The harness now raises on unknown labels.
· **Assessment:** The self-review correctly identifies and fixes a class-level bug in the shared harness machinery.
· **Recommendation:** None.

---

## Summary

T55 is a well-executed first authenticated screen. The implementation honestly handles the contract gap by showing generic failure copy, the tab-level boundary is correctly designed as lazy module state, and the suite is thorough. Phase 7's self-review added two missing mutants (TR90, TR91) and fixed a harness bug.

The most important substantive finding is that **the contract gap does not make the reason-word case vacuous** — TR86 kills real cases, and the suite is stronger than the plan predicted. The most important process finding is the harness expectation-table fix.

**TR86 disagreement.** The row was declared a survivor because the contract declares only `204` and the generated client has no typed access to a problem document. The harness reports it as `KILLED/own` because mutating the catalogue sentence still triggers the suite's reason-word vocabulary and its control. The disagreement is therefore an *expectation-label* mismatch, not a failing instrument: the suite does catch a screen that names a reason, which is a stronger position than the plan predicted.

Final verification is clean: **24/24** in the named suite, **2238/2238** in the whole suite, **10/10 regressions killed** in the harness with no survivors and no broken rows.

**Phase 8 complete.** No code or contract changed.
