<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T90 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T90 — `removeRole` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_removeRole_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3033 / 3033 passed**, 74 files |
| `python3 -I .ai/prompts/frontend/T90/artifacts/07-mutation-harness.py` | **22 / 24 regressions killed**, canary killed, **2 equivalent survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded six observations.

| Item | Verdict |
|---|---|
| "Offered on" cases pass because the button rides on Assign's gate | Found and fixed in Phase 7; rows 1-4 now kill them own |
| COMPLIANCE "no Remove" over a screen that could not show it | asserts no lookup; row 24 kills it |
| "Its own step, not Assign's" passes because neither opened | asserts Remove's message present **and** Assign's absent; rows 5, 19 kill it |
| "Enter is Assign, never Remove" passes because no step opened | asserts Assign's message present first; row 6 kills it |
| "Cancel returns focus to Remove" passes because focus was already there | `press` focuses Cancel itself before clicking, so focus must move; row 11 kills it |
| "Template-held role stays" asserts a list the handler built | asserts the second read happened and the row shows its answer; rows 9, 10 kill it |
| The refusals pass because the step never opens for anything | the trimmed/encoded case opens and confirms; row 13 kills it |

## 3 · The test manifest

The named suite contains **28 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN sees Remove beside Assign on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION; not on DELETED; COMPLIANCE has no lookup, Remove, or requests |
| AC2 | 4 | Remove opens its own step naming role, account and template caveat; focus on Cancel; Confirm sends snapshot; typing after step does not change it; Cancel returns focus to Remove; Enter is Assign; opening Remove replaces Assign's step |
| AC3 | 3 | 204 shows directly line, account kept, roles re-read; template-held role survives the 204 and stays listed; every line says "directly" and the step says a template-held role stays |
| AC4 | 5 | 404, 403, 409, 500, transport each show their line, keep account, re-read only if role may still be held; no server text |
| AC5 | 2 | Empty/slash/percent/double-dot/65-chars refused locally; name trimmed and encoded, never re-cased |
| AC6 | 4 | One action in flight blocks others both ways; new lookup supersedes Remove; no catalogue key names leak; T90 recorded in `tasks.md` |

## 4 · Harness review

### 4.1 Phase 10 reports 22 / 22 killable killed

The harness covers:

- **Availability (TR-T90-1 to -4, -24):** Remove offered nowhere, on DELETED, only on ACTIVE, not on ACTIVE, COMPLIANCE gets lookup.
- **Step and dispatch (TR-T90-5 to -7, -11 to -13, -19):** Remove opens Assign's step, Enter opens Remove's step, Remove sends POST, Cancel returns focus nowhere, Remove ignores guard, Remove skips refusals, step names missing key.
- **Response handling (TR-T90-8 to -10):** Remove sends live field, 204 not success, outcome clears account.
- **Copy mapping (TR-T90-14 to -18, -20 to -22):** 404→forbidden, 403→failed, failure→Assign's line, success→Assign's line, busy→Assign's, 409→Assign conflict, success drops "directly", step drops template caveat.
- **Predicted/equivalent survivors (TR-T90-23, -25):** Cancel key swapped (equivalent), field gated on Assign alone (equivalent while gates agree).

### 4.2 Equivalent survivors

- **TR-T90-23 equivalent:** Remove's Cancel key swapped for Assign's. Both say "Cancel", so no observable change.
- **TR-T90-25 equivalent:** the field renders only when Assign is offered. Since `OFFERED.assignRole` and `OFFERED.removeRole` are currently the same predicate, this is equivalent to the actual code.

### 4.3 Independent run: 22 / 24 regressions killed

The independent run reports 24 non-canary regressions, of which 22 were killed. The two surviving rows are:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T90-23 | survivor | SURVIVED | **Equivalent**: Remove's Cancel key swapped for Assign's. Both say "Cancel", so no observable change. |
| TR-T90-25 | survivor | SURVIVED | **Equivalent**: the field renders only when Assign is offered. Since `OFFERED.assignRole` and `OFFERED.removeRole` are currently the same predicate, this is equivalent to the actual code. |

All 22 killable regressions were killed by the named suite. The canary was killed and no rows were broken. There are no disagreements between the independent run and the Phase 10 predictions.

### 4.4 Canary is killed

TR-T90-1 removes the Remove offer. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 The "offered on" cases now kill their own rows

After the Phase 7 fix, each availability mutant is caught by T90's own suite. This is important because the bug was that Remove's button rendered inside Assign's gate.

### 5.2 The step-distinction case asserts both presence and absence

AC2's first case asserts Remove's confirm message is present **and** Assign's is absent, so a mutant that opens Assign's step instead of Remove's cannot pass by accident.

### 5.3 Focus return is tested by moving focus first

The Cancel-focus case uses `press`, which focuses the button before clicking. If focus were already on Cancel from the step open, the test would still prove it returns there because `press` moves it away first.

### 5.4 Template-held role case asserts the re-read, not the handler

AC3's second case asserts `rolesRequests()` has length 2 and the row shows the server's answer. A mutant that built the list locally would not produce two GET requests.

### 5.5 Refusals are proven by a positive sendable case

AC5's trimmed/encoded case opens a step and confirms, proving the refusal cases are not vacuous.

## 6 · Limitations honestly recorded

- **TR-T90-23 and TR-T90-25 are equivalent survivors:** no observable change while the gates and Cancel copy agree.
- **Per-case coverage:** 27/28 instances killed by non-canary rows. The one left is the `tasks.md` record, a static check.

## 7 · Conclusion

T90's suite is rigorous and fully audited. Every killable regression is killed, the equivalent survivors are documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3033 / 3033 |
| **Harness (independent run)** | 22 / 24 regressions killed, canary killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
