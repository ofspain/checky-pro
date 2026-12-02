<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T56 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim from `spec/frontend/tasks.md:105`):**
> 56. **Breach rejection shows server copy.** A breach rejection shows the server's message as returned. Verifies `breachRejectionShowsServerMessageWithoutClientLookup`. Cites R17.

---

## Findings

### 1 · The contract gap from Phase 1 is now closed
· **Issue:** Phase 1 recorded T56 as **BLOCKED** because `contracts/api/auth.yaml` declared no `400` responses and the generated client could not see `detail`. The contract has since been amended.
· **Severity:** **Positive / Context**
· **Evidence:**
  - `contracts/api/auth.yaml:33-42` now declares `400` with `application/problem+json` for `POST /accounts`.
  - `contracts/api/auth.yaml:147-158` now declares `400` with `application/problem+json` for `POST /accounts/me/password`.
  - `contracts/api/auth.yaml:123-132` now declares `400` with `application/problem+json` for `POST /accounts/password-reset`.
  - `libs/ts/api-client/src/generated/auth.ts:650-680`, `:770-802`, and `:804-833` reflect these typed error responses.
· **Why it matters:** T56 is no longer blocked on the contract. The blocker was cleared, but no `01b-blockers-cleared.md` artifact exists to record when or why. The design challenge accepts the new state but notes the missing provenance.
· **Recommended brief amendment:** Add a short paragraph confirming the contract was amended and T56 is unblocked, or create the missing `01b-blockers-cleared.md` artifact.

### 2 · The task scope excludes the reset screen, and that decision is load-bearing
· **Issue:** The brief scopes T56 to `ChangePasswordScreen` and `RegisterScreen` only, leaving `PasswordResetScreen` untouched. This resolves OQ-T56-3 implicitly.
· **Severity:** **Positive**
· **Evidence:** T54's suite asserts uniform failure for reset (`passwordResetFailureUsesSameUniformMessage.test.tsx`). Opening reset to server-detail copy would reopen T54.
· **Why it matters:** The implicit resolution is correct, but it should be explicit in the frozen brief so a later task does not revisit it.
· **Recommended brief amendment:** State explicitly that `/accounts/password-reset` is out of scope for R17's detail copy because R15's uniform failure governs it.

### 3 · `RegisterScreen` has no failure state, and adding one is a real change
· **Issue:** `RegisterScreen.tsx:86` has only `'idle' | 'submitting'` states. AC3 requires showing a 400 `validation-error` detail and keeping the visitor on the form.
· **Severity:** **High**
· **Evidence:**
  - `RegisterScreen.tsx:100-101` currently navigates to `register/sent` on any resolved promise and returns to idle on rejection.
  - The screen has no `failure` status and no place to render `detail`.
· **Why it matters:** This is not a wording change; it is a new UI state. The brief mentions OQ-T56-4 but does not decide it. The freeze must ratify that registration now shows policy rejection copy.
· **Recommended brief amendment:** Decide OQ-T56-4 (does registration show a failure state?) and lock the answer. If yes, specify whether the password field is cleared (OQ-T56-7).

### 4 · The success-condition change for registration is subtle
· **Issue:** Because `openapi-fetch` resolves for every HTTP answer, `RegisterScreen` currently navigates on any response — 202, 409, 500. T56 must change the condition to navigate only on 202.
· **Severity:** **High**
· **Evidence:** `RegisterScreen.tsx:100-101` uses `.then(() => navigate(...), () => setStatus('idle'))`.
· **Why it matters:** A 400 validation-error must stay on the form. A 409 or 500 currently navigates to `register/sent`, which may be wrong if R2's identical-acknowledgement claim still covers them. The brief says AC4 keeps the 202 path unchanged, but it does not explicitly decide what 409/500 do.
· **Recommended brief amendment:** Clarify the response-status branches: 202 → navigate; 400 validation-error → show detail on form; other statuses → ? (likely navigate, preserving R2, but state it).

### 5 · `parseAs: 'stream'` plus manual parse is the right shape, but deserves a note on typed errors
· **Issue:** The generated client now types the 400 response as `ProblemDetail`, so `error.detail` is available. The brief plans to keep `parseAs: 'stream'` and read `response.json()` manually.
· **Severity:** **Medium**
· **Evidence:**
  - T175's scan requires non-readers to use `parseAs: 'stream'`.
  - Both screens' success paths do not read the body, so `parseAs: 'stream'` is still required.
  - With `parseAs: 'stream'`, the generated client's typed `error` object is not populated; the screen must read from `response`.
· **Why it matters:** The design is correct but unusual: the screen ignores the typed error and parses manually. A reader may wonder why. The brief should explain that the success path's non-reader status forces `parseAs: 'stream'`, and the failure path therefore parses manually.
· **Recommended brief amendment:** Add a note explaining why the typed `error` is not used.

### 6 · Provenance testing is well-planned
· **Severity:** **Positive**
· **Evidence:** The brief plans TR120 (hardcoded breach sentence) and TR121 (hardcoded sentence beside the correct read) to test AC5.
· **Assessment:** This follows T52's two-ended provenance pattern and should catch a screen that renders the right sentence from the wrong source.
· **Recommendation:** None.

### 7 · The open questions for mismatch copy, raw detail, and field clearing need answers
· **Issue:** OQ-T56-5, OQ-T56-6, and OQ-T56-7 remain open in the brief.
· **Severity:** **Medium**
· **Evidence:**
  - OQ-T56-5: whether mismatch gets its own catalogue string or reuses `account.failureMessage`.
  - OQ-T56-6: whether `detail` is rendered raw (React escapes it).
  - OQ-T56-7: whether registration's 400 clears the password field.
· **Why it matters:** These affect catalogue keys, test assertions, and UX. A design challenge cannot leave them as defaults.
· **Recommended brief amendment:** Decide each in Phase 4 with a rationale. Default recommendations: (5) own string so the two 400s read differently; (6) render raw via `<Text>` because React escapes HTML; (7) leave the field filled so the visitor can edit.

### 8 · The file list is topic-based and admits it will be redone
· **Issue:** §7 says "Phase 5 will redo this by instrument, because T55's freeze predicted by topic and was wrong three times."
· **Severity:** **Medium**
· **Evidence:** The brief lists expected files by topic rather than by which tests pin them.
· **Why it matters:** Accepting a topic-based file list means accepting uncertainty about regressions. T55's lesson is that the real file set is discovered by instrument, not topic.
· **Recommended brief amendment:** Either do the instrument-based file list now (grep for `account.failureMessage`, `register/sent` navigation, T175 census, etc.) or explicitly carry the risk.

### 9 · `ChangePasswordScreen`'s existing comment will become stale
· **Issue:** `ChangePasswordScreen.tsx:21-26` says the contract declares only `204` and the screen cannot see `CURRENT_PASSWORD_MISMATCH`.
· **Severity:** **Low**
· **Evidence:** The comment is accurate today but will be false once the contract amendment is in the same branch and T56 is implemented.
· **Why it matters:** A stale comment is a hazard for the next reader. T56's implementation should rewrite this comment rather than leave it.
· **Recommended brief amendment:** Add AC10: update `ChangePasswordScreen.tsx` header comment to reflect the new contract state.

### 10 · T55's tests will need careful handling
· **Issue:** `changePasswordRequiresCurrentPassword.test.tsx:271-291` asserts generic failure copy for a 400. Once T56 renders `detail` for validation-error, that fixture will show server detail, not generic copy.
· **Severity:** **Medium**
· **Evidence:** The brief lists `changePasswordRequiresCurrentPassword.test.tsx` as expected to need updating.
· **Why it matters:** The T55 cases need to be retargeted to the mismatch type (`current-password-mismatch`) or adjusted to assert the new detail behaviour. This is cross-task coupling.
· **Recommended brief amendment:** Specify exactly how T55's cases change: the 400 fixture becomes `current-password-mismatch` (no detail) for generic-copy assertions, and a new `validation-error` fixture tests detail copy.

### 11 · T57 citation is correctly designed
· **Severity:** **Positive**
· **Evidence:** AC8 cites T57's owning case by exact assertion.
· **Assessment:** Follows T173's pattern and avoids duplicating T57's tree-wide scan.
· **Recommendation:** None.

### 12 · AC7 malformed-body fallback is necessary and testable
· **Severity:** **Positive**
· **Evidence:** AC7 requires a malformed or absent problem body to fall back to generic copy.
· **Assessment:** This guards against server misbehaviour and JSON parse errors.
· **Recommendation:** None.

---

## Summary

T56 is now unblocked by the contract amendment. Its hardest design challenges are:

1. **Adding a failure state to `RegisterScreen`** (finding 3), which currently has none.
2. **Changing registration's response-condition from "resolved → navigate" to "202 → navigate"** (finding 4).
3. **Resolving the three open UX questions** (finding 7): mismatch copy, raw detail rendering, and field clearing.
4. **Doing the instrument-based file list now rather than deferring it to Phase 5** (finding 8).
5. **Handling T55 test retargeting carefully** (finding 10).

The contract amendment is the enabling change; the remaining work is deciding behaviours and measuring them. The design challenge's main job is to ensure the freeze does not leave the open questions as implicit defaults.

**Phase 3 complete.** No production or test code changed.
