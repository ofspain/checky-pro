<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T71 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T71 — Disable needs password and code |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | **52 / 52 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2598 / 2598 passed**, 56 files |
| `python3 -I .ai/prompts/frontend/T71/artifacts/07-mutation-harness.py` | **49 / 49 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 7 claim exactly.

---

## Findings

### I1 · The begin probe (Option B) is the right design
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:208` checks `response.status === 409` and sets `status='offering'`. AC1 has cases for 409→disable, 201→enrollment, and other→begin failure.
· **Assessment:** Option B matches the Phase 3 recommendation. The 409 is the only enrollment signal available without changing contracts, and using it produces a coherent UX. The screen does not add a new request; it reuses the begin call it already made.
· **Recommendation:** None.

### I2 · One `<Form>` with switching submit keeps the credential budget clean
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:510` renders one `<Form onSubmit={offeringDisable ? disable : confirm}>`. AC14 asserts the screen spells `<Form>` exactly once and the budget still permits exactly one.
· **Assessment:** This is the right answer to OQ-T71-3. Two conditionally-rendered forms would still count as two source hits, so the single form with conditional children is both behaviourally correct and budget-compliant.
· **Recommendation:** None.

### I3 · The ref guard for double-submit is necessary and correct
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:367` checks `removing.current` before sending. `TR-T71-9` targeted the status-based guard; `TR-T71-10` targeted raising the ref before the completeness check; `TR-T71-11` targeted never lowering it.
· **Assessment:** The suite found a real concurrency hole. A render-value guard fails when two clicks are dispatched before React commits the first `setStatus`. The ref is written synchronously and correctly prevents the second request.
· **Recommendation:** None.

### I4 · Password is not trimmed; code is trimmed
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:379` trims only `disableCode`; `disablePassword` is sent as-typed. AC2 has cases for whitespace-only password being sent and whitespace-only code being refused locally.
· **Assessment:** The asymmetry is deliberate and well-reasoned. A password may legitimately contain spaces; a TOTP code cannot. This avoids the screen guessing at a question that belongs to the server.
· **Recommendation:** None.

### I5 · Branching on status code, not problem type
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:208` checks `response.status === 409`, not the `type` field. AC13 pins the fixture to the measured `checky.pro/problems/mfa-already-enrolled` shape and asserts T68/T70 no longer use the wrong `urn:themistra:` prefix.
· **Assessment:** This fixes a fixture drift that had survived two tasks because nothing read the `type`. The suite now guards its own premise.
· **Recommendation:** None.

### I6 · Rejection lines are separate and honest
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:417-418` maps 400→password, 401→code, otherwise→unknown. AC5 has separate cases for wrong password and wrong code; AC4's unknown-arm cases cover 404/500/transport failure.
· **Assessment:** The implementation distinguishes what the server distinguishes, rather than collapsing rejections into one line as the confirm step does. The justification in the suite header explains why the asymmetry with T67 is correct.
· **Recommendation:** None.

### I7 · Final-401 declaration and both halves of `isFinal401` are tested
· **Severity:** Positive
· **Evidence:** `api/client.ts` includes `'DELETE /accounts/me/mfa/totp'`. AC7 asserts membership, no renewal on a 401 without `WWW-Authenticate`, and renewal on a 401 with `WWW-Authenticate`.
· **Assessment:** This is the correct way to prevent a wrong code from ending the session while still allowing token renewal for an expired bearer. Both halves are load-bearing.
· **Recommendation:** None.

### I8 · Focus management is specific to the two-field form
· **Severity:** Positive
· **Evidence:** Effects at `MfaEnrollmentScreen.tsx:230-234` and `:249-255` move focus to the heading on view switch, to the password on incomplete, and to the refused field on rejection.
· **Assessment:** T67's rule — focus stays on the field to be corrected — is applied correctly to a form with two credentials. The server-refused field gets focus.
· **Recommendation:** None.

### I9 · Credential clearing is source-pinned honestly
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:411-412` clears `disablePassword` and `disableCode` on 204. AC6's "clears both values in the success arm" case explains that no behavioural claim can see this because the form unmounts.
· **Assessment:** This is the right way to handle an unobservable but important correctness property: state it, source-pin it, and explain why it cannot be tested behaviourally.
· **Recommendation:** None.

### I10 · Predecessor scope scans are correctly narrowed
· **Severity:** Positive
· **Evidence:** AC11 asserts no predecessor still forbids `/disable/`, `/currentPassword/`, or `/PasswordField/`; T70's union no longer lists T71 and still lists T72; each predecessor still forbids T72's words.
· **Assessment:** T70's union mechanism is used as intended. The both-directions pin (each predecessor carries the needle) is stronger than the first draft's `toBeGreaterThan(0)` threshold.
· **Recommendation:** None.

### I11 · The L2 credential prose and MfaEnrollmentScreen row are stale
· **Severity:** Concern
· **Evidence:** `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx:460-461` still says the SPA collects a password "exactly once, to create an account, and never to authenticate one". The `MfaEnrollmentScreen.tsx` row at `:569-575` still says "TASK 67 ... R11 clause 2 REQUIRES this form - a confirm step" and does not mention T71 or R12.
· **Assessment:** The count is still right (one form) and the harness passes, but the documentation in the credential table is now false and misleading. T71 collects a password to re-authenticate an authenticated management action (R12), which is not "creating an account" and not "interactive login". The prose needs to distinguish:
  - login: never in this SPA (L2);
  - account creation: R1;
  - authenticated management requiring re-authentication: R16 (change password) and R12 (disable MFA).
  The `MfaEnrollmentScreen.tsx` row's `why` should mention both R11 clause 2 and R12.
· **Recommendation:** Update the block comment and the `MfaEnrollmentScreen.tsx` row in Phase 9. This is a prose/reason change, not a count change.

### I12 · The status union is large but follows the file's pattern
· **Severity:** Observation
· **Evidence:** `status` now has eight values: `'submitting' | 'ready' | 'confirming' | 'confirmed' | 'failure' | 'offering' | 'disabling' | 'disabled'`.
· **Assessment:** Phase 3 recommended a separate `view` mode and `disableStatus`. The implementation instead extended the existing flat union, which is consistent with the file's existing design philosophy ("one flat status"). It works, but the union is now large and `failureContext` is needed to disambiguate failures. This is acceptable for T71 but worth watching if the route gains more modes.
· **Recommendation:** None for T71.

### I13 · `confirm` still uses a render-value guard
· **Severity:** Observation
· **Evidence:** `MfaEnrollmentScreen.tsx:264` checks `if (status === 'confirming') return;`. The disable function correctly uses a ref (`removing.current`).
· **Assessment:** The suite notes this as T67's existing hole and does not fix it. It is not T71's responsibility, but the asymmetry between `confirm` and `disable` is visible.
· **Recommendation:** None for T71; track as carried T67 issue.

### I14 · Transport helper duplication remains
· **Severity:** Observation
· **Evidence:** T71's suite header notes "the eleventh copy of this shim and the twelfth of the transport below" and references `FU-T43-2`.
· **Assessment:** Pre-existing debt. T71 did not introduce it and should not fix it.
· **Recommendation:** None for T71.

### I15 · T67's `F6` (`WWW-Authenticate` CORS) remains carried
· **Severity:** Observation
· **Evidence:** Phase 7 §6 lists "T67's `F6`" as carried.
· **Assessment:** This is not a T71 defect. It should be addressed in a dedicated pass.
· **Recommendation:** None for T71.

### I16 · The per-case audit found record/source cases that needed rows
· **Severity:** Positive / Process
· **Evidence:** Phase 7 §3 notes eight untargeted cases after a clean 41/41, leading to rows 42-50. `TR-T71-50` raises the L2 credential budget; `TR-T71-43` guards the fixture.
· **Assessment:** This reinforces the project's lesson that a clean kill count does not prove every case is meaningful. The audit is what made the suite trustworthy.
· **Recommendation:** None for the code.

---

## Summary

T71 is a strong implementation of a tricky task. The design choices are coherent:

- The 409 begin response is used as the enrollment signal, avoiding an out-of-scope contracts change.
- A single form switches between enrollment confirm and disable submit, keeping the credential budget intact.
- The double-submit guard uses a ref, not a render value.
- Password and code trimming are correctly asymmetric.
- Rejections are distinguished (400 password / 401 code / other unknown).
- The final-401 declaration is asserted, and both `isFinal401` halves are tested.
- Focus moves to the right place for each outcome.
- Credentials are cleared on success and source-pinned because the form unmounts.
- Predecessor scope scans are correctly narrowed.

The harness is clean: 49/49 killed, canary killed, no survivors, no broken rows, no disagreements. The only material concern is that the prose in `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` and the reason on the `MfaEnrollmentScreen.tsx` credential row have not been updated to reflect T71's R12 re-authentication. The counts are correct, but the justification is now false and should be corrected.

**No production code changes are required for Phase 8, but a Phase 9 prose update in the credential table is recommended.**

| | |
|---|---|
| **Named suite** | 52 / 52 |
| **Whole suite** | 2598 / 2598 |
| **Harness** | 49 / 49 killed, 1 canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
