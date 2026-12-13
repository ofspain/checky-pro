<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T86 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T86 — `adminReinstateAccount` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminReinstateAccount_matchesRoleMatrix.test.tsx` | **24 / 24 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2924 / 2924 passed**, 70 files |
| `python3 -I .ai/prompts/frontend/T86/artifacts/07-mutation-harness.py` | **31 / 32 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded eight observations.

| Item | Verdict |
|---|---|
| "Not offered" over a screen that rendered nothing | each `it.each` row asserts the shown status word first; rows 2, 3 kill them |
| The COMPLIANCE order case passes over an empty list | it compares the exact two-element list after filtering to action names (shell's "Sign out" excluded by name); row 28 kills it alone |
| "Refusal withdrawn" and `aria-invalid` cleared, read where neither was ever set | both probed **set** first (the line and `aria-invalid="true"`); row 18 kills it |
| "Enter shows nothing while busy" passes because Enter never reached the form | `enter()` asserts the form exists, and the idle Enter case proves `requestSubmit()` reaches `onSubmit` (row 19 kills both) |
| "Neither opens while busy" matches a message pattern that never renders | the idle replace case asserts both messages by the same words; rows 14, 26 |
| The step-still-names-A assertion passes before the field changed | asserted **after** `typeValue(B)`; row 25 kills it in both suites |
| The 200 status words absent because the reply never landed | the success line is asserted announced and focused first |
| "No server text" can fail | not by row: no surface reads a non-200 body. A belt, as T85 |

## 3 · The test manifest

The named suite contains **24 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN: Reinstate not offered on ACTIVE/LOCKED/PENDING_VERIFICATION/DELETED; offered on SUSPENDED with Delete; COMPLIANCE: Suspend then Reinstate, no submit button, no lookup, nothing sent |
| AC2 | 3 | ADMIN reinstates shown account (field changed to B); 200 ACTIVE shows Active, withdraws Reinstate, offers Suspend; 200 PENDING_VERIFICATION shows that, offers Activate and Suspend; 409 says already lifted |
| AC3 | 3 | COMPLIANCE step names A and focuses Cancel; Confirm after field changed to B still reinstates A; 200 body unread and not rendered; Cancel returns focus |
| AC4 | 5 | COMPLIANCE 404/403/409/500/transport each render their own line and hide server text |
| AC5 | 2 | Opening Suspend replaces Reinstate step; while Reinstate is in flight both buttons busy, no new step, Enter shows nothing, late line names A |
| AC6 | 4 | Enter invalid ID: line and nothing sent; Enter valid ID: no step, refusal withdrawn; Enter while step open leaves it open; key names not leaked; T86 recorded |

## 4 · Harness review

### 4.1 Independent run: 31 / 32 regressions killed

The harness covers:

- **Role routing / availability (TR-T86-1 to -4, -28):** COMPLIANCE Reinstate rendered, ADMIN Reinstate in every state, unless DELETED, after Delete, COMPLIANCE order.
- **ADMIN routing and body (TR-T86-5 to -7):** Reinstate sends to suspend, 200 body not read, 409 uses stateless line.
- **COMPLIANCE routing and body (TR-T86-8 to -12, -24):** Reinstate sends to suspend, calls swapped, Confirm acts on field, Confirm always suspends, 409 names state, 200 body parsed.
- **COMPLIANCE step/guard behaviour (TR-T86-13 to -14, -16 to -19, -25 to -26):** second action replaces step, action opens while in flight, Enter while in flight shows line, valid Enter closes step, valid Enter leaves refusal, Enter refuses nothing, step names field, step names Suspend.
- **Busy and outcome attribution (TR-T86-15, -22 to -23):** only acting button busy, busy line always Suspend's, outcome lines always Suspend's.
- **Focus (TR-T86-20 to -21):** Cancel returns no focus, Cancel always focuses Suspend.
- **Pass 2 additions (TR-T86-29 to -33):** missing reinstate key, 404/403/409/500 mis-mapping in the shared `settle` function.

### 4.2 No broken rows and no disagreements

The independent run reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

### 4.3 The canary is live

TR-T86-1 removes Reinstate from the COMPLIANCE action order. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 The COMPLIANCE form-shape change is directly asserted

AC1's matrix case asserts the exact button list `[Suspend, Reinstate]`, with no submit button and no lookup button. This would break if the form reverted to T85's single-submit design.

### 5.2 The snapshot case is regression-hardened

Both T85 and T86 now assert that after the field is changed to B, the step message still names A. This directly kills TR-T86-25 and TR-T85-10.

### 5.3 Enter behaviour is tested in three states

AC6 tests Enter on an invalid ID, a valid ID, and while a step is open. Together they kill rows 16-19 and prove the form submit is wired correctly.

### 5.4 Busy case covers cross-action mutual exclusion

AC5's in-flight test presses Suspend and Reinstate while Reinstate is busy, asserts neither opens a step, and asserts the late success line still names A. This kills rows 14, 15, and the guard rows.

### 5.5 Outcome attribution is covered by Pass 2 rows

Rows 22-23 mutate the busy/outcome line to always use Suspend's keys. The suite's 404/403/409/500/transport cases for Reinstate, plus the key-leak case, kill these.

## 6 · Limitations honestly recorded

- **TR-T86-27 is a predicted survivor:** the COMPLIANCE 401 branch (`finish(null)`) is not driven by any test. Documented as equivalent (OQ-T85-4).
- **Per-case coverage:** 23/24 instances killed by non-canary rows. The one left is the `tasks.md` record, a static check.
- **"No server text" belt:** no surface reads a non-200 body, so the `/SERVER/` assertion is defense in depth.

## 7 · Conclusion

T86's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivor is documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 24 / 24 |
| **Whole suite** | 2924 / 2924 |
| **Harness (independent run)** | 31 / 32 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
