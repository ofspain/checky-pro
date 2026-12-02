<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T56 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T56 — Breach rejection shows server copy |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/breachRejectionShowsServerMessageWithoutClientLookup.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2291 / 2291 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T56/artifacts/07-mutation-harness.py` | **10/10 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 7 claim of a fully green 2291/2291 baseline.

---

## Findings

### I1 — The contract gap is closed and the generated client reflects it
· **Severity:** **Positive**
· **Evidence:**
  - `contracts/api/auth.yaml:147-158` now declares `400` with `application/problem+json` for `POST /accounts/me/password`.
  - `contracts/api/auth.yaml:33-42` now declares `400` with `application/problem+json` for `POST /accounts`.
  - `libs/ts/api-client/src/generated/auth.ts` reflects these typed error responses and exports `PROBLEM_CURRENT_PASSWORD_MISMATCH` and `PROBLEM_VALIDATION_ERROR`.
· **Assessment:** T56 is no longer blocked. The contract amendment enables reading `detail` through the typed client.
· **Recommendation:** None.

### I2 — `api/problemDetail.ts` is a well-designed classifier
· **Severity:** **Positive**
· **Evidence:** `frontend/src/api/problemDetail.ts:62-74` classifies errors into `policy`, `mismatch`, and `unknown`. It handles three shapes of `error`: object with detail, malformed body (string), and empty body (undefined).
· **Assessment:** The classifier is centralized, typed, and guards against malformed bodies. Importing the problem-type URIs from `@themistra/api-client` keeps raw URIs out of app source.
· **Recommendation:** None.

### I3 — `ChangePasswordScreen` correctly distinguishes the two 400s
· **Severity:** **Positive**
· **Evidence:** `frontend/src/features/account/ChangePasswordScreen.tsx:95-104` uses `classifyRejection(error)` and sets `rejection` separately from `status`. `failureCopy` at `:47-57` returns server detail for `policy`, `account.mismatchMessage` for `mismatch`, and `account.failureMessage` for `unknown`.
· **Assessment:** The status-alone trap is avoided. The three-arm design is explicit and testable.
· **Recommendation:** None.

### I4 — `RegisterScreen`'s response branching is subtle and correct
· **Severity:** **Positive**
· **Evidence:** `frontend/src/features/account/RegisterScreen.tsx:112-138` stays on the form only for a recognised `policy` rejection; everything else (202, 409, 500, unknown type, absent body) navigates to `register/sent`.
· **Assessment:** This preserves R2's identical-acknowledgement requirement for 409/500 while fixing the bug where a 400 policy rejection navigated to "Check your email".
· **Recommendation:** None.

### I5 — `response.ok` is the wrong repair, and TR123 proves it
· **Severity:** **Positive**
· **Evidence:** The Phase 7 harness notes that two existing suites send 409 and 500 and require navigation. `RegisterScreen.tsx:114-126` documents why `response.ok` would break them.
· **Assessment:** The obvious fix would have weakened enumeration protection. The actual design is better.
· **Recommendation:** None.

### I6 — `parseAs: 'stream'` coexists cleanly with problem-document parsing
· **Severity:** **Positive**
· **Evidence:** `frontend/src/api/problemDetail.ts:31-34` explains that `parseAs` is consulted only inside `response.ok`, so the library still parses the problem document on failure. Both screens keep `parseAs: 'stream'`.
· **Assessment:** T175's invariant is respected on success paths, and T56 gets typed problem documents on failure.
· **Recommendation:** None.

### I7 — Malformed and absent bodies fall back to generic copy
· **Severity:** **Positive**
· **Evidence:** `frontend/src/api/problemDetail.ts:63` returns `unknown` for non-object errors, and `:67` requires `detail` to be a non-empty string for `policy`.
· **Assessment:** AC7 is satisfied without manual JSON parsing.
· **Recommendation:** None.

### I8 — Provenance is tested from both ends
· **Severity:** **Positive**
· **Evidence:** Phase 7's TR120 hardcodes the breach sentence instead of `detail`; TR121 hardcodes it beside the correct read. Both kill.
· **Assessment:** Follows T52's two-ended provenance pattern. A screen that renders the right sentence from the wrong source is caught.
· **Recommendation:** None.

### I9 — T57's no-client-lookup clause is cited, not duplicated
· **Severity:** **Positive**
· **Evidence:** `breachRejectionShowsServerMessageWithoutClientLookup.test.tsx:27-30` documents the citation, and `:390-406` asserts the owning case text.
· **Assessment:** Follows T173's pattern and avoids duplicating T57's tree-wide scan.
· **Recommendation:** None.

### I10 — Mismatch copy is its own catalogue string
· **Severity:** **Positive**
· **Evidence:** `frontend/src/i18n/catalogue.ts:285` adds `account.mismatchMessage: 'Your current password is incorrect.'`.
· **Assessment:** OQ-T56-5 is resolved correctly. Reusing `account.failureMessage` would have made the two 400s indistinguishable.
· **Recommendation:** None.

### I11 — Server detail is rendered through `<Text>`, so React escapes it
· **Severity:** **Positive**
· **Evidence:** `RegisterScreen.tsx:161` renders `{rejectionMessage}` inside `<Text>`. `breachRejectionShowsServerMessageWithoutClientLookup.test.tsx:254-261` asserts the markup does not contain `dangerouslySetInnerHTML` and that a detail with `<img onerror=...>` renders as text.
· **Assessment:** OQ-T56-6 is resolved correctly. The first response-sourced string in the SPA is displayed safely.
· **Recommendation:** None.

### I12 — The password field is left filled on registration rejection
· **Severity:** **Positive**
· **Evidence:** `RegisterScreen.tsx:156-160` documents the decision, and `breachRejectionShowsServerMessageWithoutClientLookup.test.tsx:186-193` asserts the field value is preserved.
· **Assessment:** OQ-T56-7 is resolved correctly. Clearing would discard a long passphrase.
· **Recommendation:** None.

### I13 — TR126 exposed a vacuity by matching a comment
· **Severity:** **Positive**
· **Evidence:** Phase 7 notes that TR126 initially scored `KILLED/inherited` because the regex matched a comment in `ChangePasswordScreen.tsx:96` after the code mutation was gone.
· **Assessment:** The `inherited` attribution exposed that the case was measuring prose, not code. The fix moved the assertion to read code only.
· **Recommendation:** None.

### I14 — TR130 was added because the parseAs bug was on registration, not change-password
· **Severity:** **Positive**
· **Evidence:** Phase 7 notes that a 204 cannot carry a body, so the original parseAs test on change-password measured nothing. The real bug was on the registration call, whose success is a 202.
· **Assessment:** Correctly re-aimed the test at the endpoint where the bug could actually occur.
· **Recommendation:** None.

### I15 — `RegisterScreen`'s header comment is partly stale
· **Severity:** **Minor**
· **Evidence:** `RegisterScreen.tsx:59-65` still states "NOTHING BRANCHES ON THE RESPONSE" and "The handler awaits the call and leaves; it does not read the body, does not look at the status." T56's handler now reads `error` and branches on `classifyRejection(error).kind`.
· **Assessment:** The implementation is correct, but the comment contradicts it. A later reader may be confused. The paragraph at `:112-130` correctly documents the new behaviour, but the old paragraph at `:59-65` should be updated or removed.
· **Recommendation:** Update or remove the stale paragraph in a follow-up, or during PR preparation.

### I16 — The two record-only cases are correctly identified
· **Severity:** **Positive**
· **Evidence:** Phase 7 notes that 20 of 22 cases have targeted kills; the 2 without are records (rewritten header and discharged D-T55-2 note) that no production mutant can reach.
· **Assessment:** This is the T57 category: cases that assert on prose/records rather than behaviour.
· **Recommendation:** None.

### I17 — Harness process faults are recorded honestly
· **Severity:** **Positive**
· **Evidence:** Phase 7 §5 records that the first harness attempt died silently and wasted half an hour because a `.replace()` had no assertion and the watcher only looked for success.
· **Assessment:** Honest process recording. The fixes (assert the edit, watch for failure) are noted.
· **Recommendation:** None.

---

## Summary

T56 is a well-executed task. The contract amendment enables reading typed problem documents, `api/problemDetail.ts` provides a clean classifier, and both screens handle the three rejection arms correctly. The standout design decision is `RegisterScreen`'s branching: only a recognised policy rejection stays on the form; everything else navigates to preserve R2.

The harness found and closed real gaps: the vacuity of TR126 (matching a comment), the wrong repair of `response.ok` (TR123), and the misplacement of the parseAs test on the 204 endpoint (TR130). The coverage audit honestly identifies two record-only cases that no mutant can reach.

The only minor issue is a stale comment in `RegisterScreen.tsx` that says the handler does not branch on the response, which T56 now does.

Final verification is clean: **22/22** named suite, **2291/2291** whole suite, **10/10 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 8 complete.** No code or contract changed.
