<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T85 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T85 — `adminSuspendAccount` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx` | **23 / 23 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2900 / 2900 passed**, 69 files |
| `python3 -I .ai/prompts/frontend/T85/artifacts/07-mutation-harness.py` | **31 / 32 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded eight observations.

| Item | Verdict |
|---|---|
| "No lookup" for COMPLIANCE over a screen that rendered nothing | `compliance()` asserts the form's explanation first; rows 3, 28 kill the matrix cases |
| "No ID form" for ADMIN over a screen that rendered nothing | asserts the lookup button first (probe); row 28 kills both `it.each` instances |
| "Not offered on SUSPENDED / DELETED" because nothing rendered | asserts the shown status word first; rows 5, 6 kill each alone |
| The `json`/`text` spies cannot see a read | row 11 (`response.clone().json()`) is killed by this case: the prototype spy sees a clone's read |
| "Email absent" passes because the reply never arrived | the success line is asserted announced and focused first |
| The busy case's "no validation line" passes because the invalid entry never reached `submit()` | row 13 (guard moved after validation) is killed by this case alone |
| "No server text" can fail at all | not by row: the form never reads a body. A belt, recorded as such |
| The field-changed-to-B case passes because B was never typed | `typeValue` asserts the field exists; row 10 kills it alone |

## 3 · The test manifest

The named suite contains **23 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 6 | Role matrix (ADMIN, COMPLIANCE, ADMIN+COMPLIANCE); Suspend availability across all five status values; action order Activate-Suspend-Delete |
| AC2 | 2 | ADMIN sends to the shown account after field changed to B; 200 updates status to SUSPENDED, withdraws Suspend, keeps Delete, 409 is its own line |
| AC3 | 4 | COMPLIANCE step names the original ID; 200 body not parsed or rendered; Cancel sends nothing and returns focus; invalid ID refused |
| AC4 | 5 | COMPLIANCE 404/403/409/500/transport each render their own line and hide server text |
| AC5 | 1 | COMPLIANCE busy state ignores new input and the late line names the original ID |
| AC6 | 2 | No catalogue key name leaks; T85 recorded in `tasks.md` |

## 4 · Harness review

### 4.1 Independent run: 31 / 32 regressions killed

The harness rows cover:

- **Role routing (TR-T85-1 to -3, -28):** COMPLIANCE form rendered, ADMIN wins, COMPLIANCE not given lookup, ADMIN-only not given ID form.
- **Availability (TR-T85-4 to -7, -29, -30):** Suspend in every state, on SUSPENDED, on DELETED, after Delete, never offered, withheld from LOCKED.
- **ADMIN routing and body (TR-T85-8, -9):** Suspend sends to activate path, 200 body not read so status stays.
- **COMPLIANCE semantics (TR-T85-10 to -14, -16, -17, -23, -24, -26, -32, -33):** Confirm acts on field, 200 body parsed, submit while busy, invalid entry while busy, no guard on confirm, 404/409/403 mis-mapping, transport reports nothing, invalid ID opens step, success as may-not-have, 500 as conflict, missing key.
- **Focus and busy UX (TR-T85-18 to -22, -25):** outcome focus, step focus, Cancel focus, busy attribute, busy line.

### 4.2 No broken rows and no disagreements

The independent run reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

### 4.3 The canary is live

TR-T85-1 removes `ComplianceAccountActions` from the COMPLIANCE surface. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 The 200-body test is instrumented, not inferred

AC3's "a 200 carrying the email and SUSPENDED" case spies `Response.prototype.json` and `Response.prototype.text` and asserts neither was called. This directly kills TR-T85-11 and proves the COMPLIANCE module never reads the body.

### 5.2 The role matrix uses probes before negatives

Every "not rendered" assertion is preceded by a positive probe: the lookup button for ADMIN cases, the compliance explanation for COMPLIANCE cases, the shown status word for availability cases. This prevents vacuous passes.

### 5.3 The busy case guards both valid and invalid input

AC5 types a valid ID and an invalid ID while a request is in flight, asserting neither opens a step nor shows a validation line. This kills TR-T85-12 and TR-T85-13.

### 5.4 Outcome lines hide server text

Every failure case asserts the DOM does not contain `/SERVER/`, which catches any regression that leaks the problem detail title or detail into the UI.

## 6 · Limitations honestly recorded

- **TR-T85-27 is a predicted survivor:** the COMPLIANCE 401 branch (`finish(null)`) is not driven by any test. Documented as equivalent.
- **Per-case coverage:** 22/23 instances killed by non-canary rows. The one left is the `tasks.md` record, a static check.
- **"No server text" belt:** the COMPLIANCE form never reads a body, so the `/SERVER/` assertion is defense in depth rather than the primary detector.

## 7 · Conclusion

T85's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivor is documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 23 / 23 |
| **Whole suite** | 2900 / 2900 |
| **Harness (independent run)** | 31 / 32 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
