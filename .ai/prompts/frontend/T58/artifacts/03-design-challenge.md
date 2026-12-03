<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T58 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T58 — Identical across account states |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim from `spec/frontend/tasks.md:110`):**

> 58. **Identical across account states.** Unknown, missing, locked, suspended, and deleted accounts render identical error copy and treatment. Verifies `identityErrorsIndistinguishableAcrossAccountStates`. Cites R30, L4.

---

## Findings

### 1 · The spec verification name is already owned by T29
· **Issue:** `identityErrorsIndistinguishableAcrossAccountStates` is the file name of T29's suite (`src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx`). T58 cannot reuse it without making `package.md` §8 ambiguous.
· **Severity:** **High**
· **Evidence:**
  - `frontend/src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` exists and is 46 cases strong, built for T29.
  - Phase 1 §3 notes T29's scans (timers, state words, state gates) are already tree-wide and therefore already cover T58's surfaces for those claims.
  - T29's *behavioural* half is scoped to the OAuth callback; T58's is the three public forms.
· **Why it matters:** Two files answering to one verification name would make the spec map ambiguous and would break the convention that one file owns one named suite. The freeze must decide T58's distinct name.
· **Recommended brief amendment:**
  - Name T58's suite `accountStatesProduceIdenticalOutcomesOnPublicForms` (or similar) and update the brief's "Files to Create" entry.
  - Record OQ-T58-1 as a spec finding: `package.md` §8 maps `identityErrorsIndistinguishableAcrossAccountStates` to R30 but the file is owned by T29; T58 needs its own mapping or the existing one needs annotation.

### 2 · "Error copy" is the wrong phrase for two of the three surfaces
· **Issue:** The task statement says "render identical error copy and treatment", but `PasswordResetRequestScreen` and `ResendVerificationScreen` render **acknowledgements**, not errors, for every account state. `RegisterScreen` renders an error only for password-policy rejection (T56); account states do not produce an error path there either.
· **Severity:** **Medium**
· **Evidence:**
  - `contracts/api/auth.yaml:25-32` says `POST /accounts` answers `202` "Always returned regardless of whether the email was already registered".
  - `contracts/api/auth.yaml:83-88` says `POST /accounts/resend-verification` answers `200` "Always returned regardless of whether the email matches an account".
  - `contracts/api/auth.yaml:102-107` says `POST /accounts/password-reset-request` answers `200` "Always returned regardless of whether the email matches an account".
  - None of the three screens has an error state keyed to account state.
· **Why it matters:** If the brief treats "error copy" literally, AC1 has nothing to measure on two surfaces. The real property is **identical outcome** — copy, redirect target, DOM shape, timing — for all five states.
· **Recommended brief amendment:** Rewrite AC1 to say "each of the three surfaces produces an identical **outcome** for all five states — rendered copy, redirect target, and DOM shape". Drop the word "error" or reframe it as "where an outcome is shown".

### 3 · The injection strategy must be decided before the suite is written
· **Issue:** The contract declares no state-distinguishing response for any of the three endpoints. To make five genuinely different fixtures that test the SPA's defences, the suite must inject responses the contract forbids.
· **Severity:** **High**
· **Evidence:**
  - Phase 1 §4 lists the declared responses: `/accounts` has `202`/`400`; the other two have only `200`.
  - T29's methodology (F2, accepted) deliberately injects hostile callback arrivals that are "more hostile than SAS would send" to prove indifference.
  - The brief's AC2 requires the five fixtures be genuinely five, which is impossible if they are limited to declared responses.
· **Why it matters:** Defence in depth is the whole point of L4's "without carve-out", but the test must not pretend these are contract-valid responses. AC3 (contract claim) and AC1 (behavioural claim) must be clearly separated.
· **Recommended brief amendment:**
  - State explicitly that AC1 fixtures are **out-of-contract hostile responses** representing what a misbehaving server or proxy might send.
  - State that AC3 verifies the contract itself declares no such responses.
  - For each surface, specify the injected response shape (status, body, `ProblemDetail.type`, `detail` containing state vocabulary).

### 4 · `RegisterScreen` is the only surface that reads a 400 response
· **Issue:** After T56, `RegisterScreen` inspects `error.type` and renders `detail` for `validation-error` policy rejections. If a hostile 400 carries state vocabulary in `detail`, the screen could render it. If it carries an unrecognised `type`, the screen navigates to `register/sent`.
· **Severity:** **High**
· **Evidence:**
  - `frontend/src/features/account/RegisterScreen.tsx:142-148` branches on `classifyRejection(error).kind === 'policy'`; everything else navigates.
  - `classifyRejection` returns `policy` only for `PROBLEM_VALIDATION_ERROR` with a non-empty string `detail`.
  - A 400 whose `type` is `validation-error` and whose `detail` says "This account has been suspended" would be rendered verbatim.
· **Why it matters:** This is the one place where a state word could actually reach the visitor. T58 must decide whether the defence is (a) the server never sends such a body, or (b) the screen does not render state words even inside a policy 400.
· **Recommended brief amendment:**
  - For `RegisterScreen`, inject a 400 `validation-error` whose `detail` contains each state's vocabulary.
  - Assert either that the screen **navigates** (if T58 treats any non-password-policy 400 as non-policy) or that the rendered text **contains no state word** (if it stays on form).
  - Note that the current `classifyRejection` design will treat an unknown `type` as non-policy and navigate; a `validation-error` with state words is the only dangerous shape.

### 5 · `PasswordResetRequestScreen` and `ResendVerificationScreen` never read the response
· **Issue:** Both screens use `.then(() => acknowledged, () => unsent)` and ignore the response value. Their uniformity is a property of not looking, not of what they see.
· **Severity:** **Positive / Observation**
· **Evidence:**
  - `PasswordResetRequestScreen.tsx:73-75`: `.then(() => setStatus('acknowledged'), () => setStatus('unsent'))`.
  - `ResendVerificationScreen.tsx:98-99`: same shape.
  - Both pass `parseAs: 'stream'` so the body is never parsed.
· **Why it matters:** The behavioural claim is easy to satisfy on these two surfaces, but the test must still prove it. Source scans that assert "the response is not read" are as important as behavioural equivalence.
· **Recommended brief amendment:** Add AC1b: for reset/request and resend-verification, the source scan proves the settle handler takes no argument and never reads `response.ok`, `response.status`, or the body.

### 6 · T58 must not duplicate T47, T50, T51, or T52
· **Issue:** Existing uniformity suites already cover key properties of these surfaces: T47 (registration existing vs new email), T50/T51 (resend verification acknowledgement), T52 (password reset request acknowledgement).
· **Severity:** **Medium**
· **Evidence:**
  - `registrationAcknowledgementIsIdenticalForExistingAndNewEmails.test.tsx` proves registration navigates identically for 202 and 409.
  - `resendVerificationAcknowledgementIsUniformAndNeedsNoSession.test.tsx` proves the resend acknowledgement is uniform.
  - `passwordResetRequestAcknowledgementIsUniform.test.tsx` proves the reset request acknowledgement is uniform.
· **Why it matters:** T58's value is the **account-state dimension**, not a general uniformity re-proof. Duplication would create maintenance burden and conflicting ownership.
· **Recommended brief amendment:** Add a scope note mapping T58 cases to the *account-state* claim only, and explicitly citing the existing suites for existence-based and general uniformity.

### 7 · T29's tree-wide scans should be cited, not rerun
· **Issue:** T29 already scans for state words, timers, account-state gates, and role gates across all production source. Rerunning them in T58 would be duplication.
· **Severity:** **Medium**
· **Evidence:**
  - `frontend/src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` contains the `ACCOUNT_STATE_GATE`, timer allowlist, and state-word scans.
  - Phase 1 §3 states these scans are already tree-wide.
· **Why it matters:** AC7 should cite T29 by exact assertion. Any T58-local scan should be bounded to the three surface files and to behaviours T29 cannot observe (e.g., the response-injection outcomes).
· **Recommended brief amendment:** Rewrite AC7 to require citing T29's exact assertions for tree-wide scans, and limit T58's own scans to the three surfaces' response handling.

### 8 · AC4 styling claim overlaps with T29 and T173
· **Issue:** T29 already asserts no production module contains `className`, `style=`, `styled` or `.css`. T173 is tasked with making AC4 non-trivial.
· **Severity:** **Low**
· **Evidence:**
  - T29's suite header says its "identical visual treatment" is a pin, not a proof, and that T173 owns making AC4 non-trivial.
  - The three T58 surfaces use no className or inline style today.
· **Why it matters:** T58 should not re-prove what T29 and T173 own. A local scan of the three surface files is fine, but the tree-wide claim belongs to T29.
· **Recommended brief amendment:** Narrow AC4 to "no class attribute and no inline style on the three surfaces varies with the injected response", and cite T29/T173 for the tree-wide pin.

### 9 · A canary is required and its design is straightforward
· **Issue:** The core assertions are equivalences; an equivalence over two identical nothings is vacuous.
· **Severity:** **Medium**
· **Evidence:** The brief's "Required Tests" already requires a canary.
· **Why it matters:** The canary must make every behavioural case fail. The natural shape is to answer every injected response with the same neutral 200 and assert the outcomes are still identical — but that would not fail cases that assert the response vocabulary is absent. A better canary makes the responses differ in a way that would leak if the screen read them, e.g., return a 400 with state detail on reset/request and resend-verification.
· **Recommended brief amendment:** Specify the canary shape: for each surface, return a response that would distinguish states if read, and assert the screen still renders the uniform outcome.

### 10 · Clock-at-zero timing can reuse T29's fake-timer approach
· **Issue:** AC5 requires no surface defers anything behind a timer. The three screens are synchronous in their handlers.
· **Severity:** **Low**
· **Evidence:**
  - T29's `arriveUnderFakeClock` uses `vi.useFakeTimers()` and a microtask-only flush.
  - None of the three screens uses `setTimeout` in the submit path.
· **Why it matters:** T58 does not need to reinvent the helper; it can cite T29's approach.
· **Recommended brief amendment:** Note that AC5 is satisfied by T29's existing fake-timer pattern and T58 will cite/apply it to the three surfaces.

### 11 · The T59 boundary must be explicit in the suite
· **Issue:** T58 covers account states on public forms; T59 covers token states (verify, reset). The suite must not silently claim token-state uniformity.
· **Severity:** **Medium**
· **Evidence:** Phase 1 §5 maps `verify` and `reset` to T59.
· **Why it matters:** A reader of T58's suite should immediately see what is out of scope.
· **Recommended brief amendment:** Keep AC8: T58's suite states the T59 boundary and cites the token-state surfaces as excluded.

### 12 · No production change is expected, but measurement may reveal findings
· **Issue:** The brief says "Expected: none" for files to modify. If a surface is found not to be uniform, that is a finding, not a silent fix.
· **Severity:** **Positive / Process**
· **Evidence:** Phase 1 §6 states the surfaces are already uniform because the contract gives them nothing to branch on.
· **Why it matters:** The design challenge must lock the "measurement only" stance so the implementation phase does not drift into editing production code.
· **Recommended brief amendment:** Add a locked decision: "T58 is a measurement task. Any non-uniformity found in Phase 4–7 is reported as a finding; production code is changed only under explicit owner approval."

### 13 · Harness design: the row that matters is a surface that branches on a state
· **Issue:** The mutation harness must include a row that restores a state branch and kills AC1.
· **Severity:** **Medium**
· **Evidence:** The brief's "Required Tests" says harness rows must include the one that matters: a surface that branches on a state must kill AC1.
· **Why it matters:** Equivalence suites are particularly vulnerable to vacuous kills. The harness row should edit one of the three screens to read the response and branch on the injected state, then assert the test fails.
· **Recommended brief amendment:** Add a harness requirement: TR-T58-1 restores a state branch in one of the three screens and must be killed by AC1.

### 14 · The five state fixtures should reuse T29's shape, not redefine it
· **Issue:** The five states and their hostile vocabulary are already defined in T29.
· **Severity:** **Low**
· **Evidence:** `frontend/src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx:143-174` defines `ACCOUNT_STATES` with `state`, `error`, `description`, and `uri`.
· **Why it matters:** Reusing the shape keeps T58 consistent with T29 and avoids subtle drift. However, T58 should define its own fixtures because the response shapes differ (T29 uses OAuth callback params; T58 uses HTTP response bodies).
· **Recommended brief amendment:** Define T58's own `ACCOUNT_STATES` array mirroring T29's five entries but adapted to the endpoint response shapes, and add a control asserting the arrays enumerate the same states.

---

## Summary

T58's hardest design challenges are:

1. **Naming the suite distinctly** (finding 1) because T29 owns the spec's verification name.
2. **Reframing "error copy" as "identical outcome"** (finding 2) so AC1 has content on acknowledgement-only surfaces.
3. **Deciding the injection strategy** (finding 3) — out-of-contract hostile responses are legitimate for defence in depth, but must be explicitly labelled as such.
4. **Handling `RegisterScreen`'s 400 policy branch** (finding 4) — the only surface where a state word could actually be rendered.
5. **Avoiding duplication with T29, T47, T50, T51, T52, and T173** (findings 6–8) by citing and bounding rather than re-proving.
6. **Designing a load-bearing canary and harness row** (findings 9 and 13) for an equivalence suite.

The freeze should decide these before any test code is written. The central tension is that the contract already makes the three surfaces uniform by declaring only one response; T58's value is proving the SPA stays uniform even when given responses the contract forbids.

**Phase 3 complete.** No production or test code changed.
