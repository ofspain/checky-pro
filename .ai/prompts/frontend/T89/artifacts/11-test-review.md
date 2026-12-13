<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T89 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T89 — `assignRole` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_assignRole_matchesRoleMatrix.test.tsx` | **35 / 35 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3005 / 3005 passed**, 73 files |
| `python3 -I .ai/prompts/frontend/T89/artifacts/07-mutation-harness.py` | **39 / 40 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded six observations.

| Item | Verdict |
|---|---|
| COMPLIANCE "neither" over a screen that could never show them | Fixed in Phase 7: the case now asserts no lookup button; row 41 kills it |
| DELETED "neither" over an empty screen | asserts the status word Deleted first; row 2 kills it |
| "Refused" cases pass because no step could open anyway | the sendable case opens a step for each of five names; rows 18, 22 kill it |
| "Focus on Cancel" passes by accident | `press` focuses Assign first; row 40 kills through missing key, and T83 focus rows hold the effect |
| "The stale list never comes back" passes because the first read never landed | the case releases it after the re-read rendered, and asserts the row first; row 12 kills it alone |
| "Encoded" asserts a path the handler built | `requests()` reads the Request's own URL; row 29 kills it |
| `not.toMatch(/SERVER/)` | a belt, as in T83-T88 |

## 3 · The test manifest

The named suite contains **35 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN sees field+Assign on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION; not on DELETED; COMPLIANCE has no lookup, field, Assign, or requests |
| AC2 | 4 | Step names role+account; focus on Cancel; Confirm sends snapshotted name; typing after step does not change it; Cancel sends nothing and returns focus; Enter in field is Assign; trimming and case preservation |
| AC3 | 4 | 204 shows holds line, account kept, roles re-read Loading→list; stale pre-assignment roles reply cannot overwrite; busy line during POST; success copy is idempotent |
| AC4 | 5 | 404, 409, 403, 500, transport each show their line, keep account, re-read only if role may now be held; no server text |
| AC5 | 4 | Empty/blank/slash/backslash/percent/semicolon/dot/double-dot/65-chars refused locally; 64-chars/dot-inside/?#+ sendable; space and é encoded; refusal clears step and vice versa |
| AC6 | 4 | One action in flight blocks others both ways; new lookup supersedes Assign and clears field; no catalogue key names leak; T89 recorded in `tasks.md` |

## 4 · Harness review

### 4.1 Phase 10 reports 39 / 39 killable killed

The harness covers:

- **Availability (TR-T89-1 to -2, -38 to -39):** Assign offered nowhere, offered on DELETED, offered only on ACTIVE, not offered on ACTIVE.
- **Snapshot and field behaviour (TR-T89-3 to -6, -13, -24 to -25, -28):** Confirm sends live field, step follows live field, not trimmed, upper-cased, lookup leaves name in field, refusal leaves step open, sendable name leaves refusal, Enter does nothing.
- **Response handling (TR-T89-7 to -11):** 204 not success, no re-read after 204, no re-read after failed, re-read after every answer, assign outcome clears account.
- **Roles generation (TR-T89-12):** loadRoles takes no new generation.
- **Sendability bounds (TR-T89-14 to -23):** slash/percent/semicolon/backslash sendable, dot anywhere refused, `.`/`..` sendable, 65 sendable, 64 refused, empty sendable.
- **UI state (TR-T89-26 to -27, -33 to -36):** Assign ignores guard, field not invalid, Cancel returns focus nowhere, busy line is Suspend's, success copy says 'was assigned', refusal line not rendered.
- **Endpoint and copy mapping (TR-T89-29 to -32):** sends to reinstate, 409 shows may-not-hold, 404 shows forbidden, line given no role name.
- **Predicted survivor (TR-T89-37):** 401 shows failure line.

### 4.2 Predicted survivor

- **TR-T89-37 predicted survivor:** a 401 roles/assign read shows the failed line. No case drives a 401.

### 4.3 Independent run: 39 / 40 regressions killed

The independent run reports 40 non-canary regressions, of which 39 were killed. The single surviving row is:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T89-37 | survivor | SURVIVED | **Predicted survivor**: a 401 roles/assign read shows the failed line; no case drives a 401. |

All 39 killable regressions were killed by the named suite. The canary was killed and no rows were broken. There are no disagreements between the independent run and the Phase 10 predictions.

### 4.4 Canary is killed

TR-T89-1 removes the Assign offer. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 Exact request lists prevent hidden requests

AC2 and AC5 assert the exact POST path or empty posts list. Any unexpected request is recorded before the mock handler throws, so the assertion fails.

### 5.2 Superseding is asserted with a held POST

AC6's lookup-superseding case holds the Assign POST, looks up B, and only then releases the POST. It asserts the success line never appears beside B and the field is cleared.

### 5.3 Encoding is asserted against the actual request URL

AC5's space/é case uses `requests()` to read the Request's own URL, not the handler's pattern, so the test proves the generated client encoded the name.

### 5.4 Stale-roles case releases the old read after the re-read

AC3's second case intentionally lets the first roles read land *after* the re-read has already rendered, proving the generation guard rejects it.

### 5.5 One-in-flight is bidirectional

AC6's first case confirms both that Assign blocks other actions and that another action blocks Assign.

## 6 · Limitations honestly recorded

- **TR-T89-37 is a predicted survivor:** 401 undriven.
- **Per-case coverage:** 34/35 instances killed by non-canary rows. The one left is the `tasks.md` record, a static check.

## 7 · Conclusion

T89's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivor is documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 35 / 35 |
| **Whole suite** | 3005 / 3005 |
| **Harness (independent run)** | 39 / 40 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
