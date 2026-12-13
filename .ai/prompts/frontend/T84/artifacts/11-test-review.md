<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T84 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T84 — `adminActivateAccount` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminActivateAccount_matchesRoleMatrix.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2877 / 2877 passed**, 68 files |
| `python3 -I .ai/prompts/frontend/T84/artifacts/07-mutation-harness.py` | **23 / 24 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded five observations.

| Item | Verdict |
|---|---|
| "No Activate" over a screen where nothing rendered | Every no-Activate case first asserts Delete is there (probe) or the DELETED status word |
| Order case passes because one button is missing | Asserts exact two-element list; row 3 kills it alone |
| "Activate replaces Delete's step" passes because Delete's never opened | Asserts Delete's message is present first |
| Interleaving case passes because B's step never renders | After A settles it opens B's step and sends; final POST list is exactly `[A, B]`; row 10 kills only this case |
| AC4 passes on a page already Active | Asserts "not verified" before activating |
| Busy case's "nothing opens" checks a name that never renders | Each pressed button is asserted present by `press()` |

## 3 · The test manifest

The named suite contains **22 vitest tests** across **8 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 4 | `PENDING_VERIFICATION`: Activate and Delete in order; ACTIVE/LOCKED/SUSPENDED/unknown: Delete only; DELETED: neither; COMPLIANCE: no lookup surface, no request |
| AC2 | 1 | Activate targets the shown account after field is changed to B; no DELETE sent |
| AC3 | 3 | Step focuses Cancel, described by message; Cancel sends nothing and returns focus; opening Activate after Delete replaces the step |
| AC4 | 1 | 200 updates status to Active, email to Verified, withdraws Activate, keeps Delete, announces and focuses activated line |
| AC5 | 5 | 404, 403, 409, 500, transport each render their own line, focus, clear result, deny server title/detail |
| AC6 | 1 | Busy line in region, both buttons `aria-busy`, neither opens a step while running |
| AC7 | 2 | Lookup supersedes activation (200 landing after B); double-send interleaving impossible (A in flight → B → A settles → second B press sends nothing) |
| AC8 | 2 | Every activate catalogue key rendered through `t()` and no key name leaks; T84 recorded in `tasks.md` |

## 4 · Harness review

### 4.1 Independent run: 23 / 24 regressions killed

The harness rows cover:

- **Availability (TR-T84-2, -3, -20):** Activate in every state, Delete before Activate, Activate on DELETED too.
- **Routing (TR-T84-4, -5):** Activate sends DELETE, target is field not shown account.
- **Confirmation (TR-T84-6 to -8):** no confirmation, Cancel no focus, Activate shows Delete's message.
- **Outcome mapping (TR-T84-9, -14, -15, -18, -23 to -25):** 409 as failure, activated line says deleted, busy line says deleting, 409 line is Delete's, 404/403 as failure, other status as conflict.
- **Concurrency (TR-T84-10 to -12, -19, -22):** lookup releases guard, only acting button busy, press while busy opens step, confirm no focus, no generation check.
- **200 body (TR-T84-16, -17):** activate 200 body not read, activate transport failure reports nothing.
- **Matrix (TR-T84-21):** COMPLIANCE offered the lookup.

### 4.2 No broken rows and no disagreements

The independent run reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

### 4.3 The canary is live

TR-T84-1 removes Activate from the offered actions. It is expected to fail many ADMIN cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 The interleaving case is a genuine regression test

AC7's second test (`A in flight, look up B…`) is not merely a superseding test. It verifies that:
- the guard stays held while A is in flight, so B cannot be acted on;
- after A settles, B can be acted on;
- while B is in flight, a second press opens no step;
- exactly two POSTs are sent: `[A, B]`.

This is the only case that kills TR-T84-10.

### 5.2 Order assertion is exact

AC1 asserts the two action buttons appear as `[Activate, Delete]`, not just that both exist. This kills TR-T84-3 alone.

### 5.3 Shared code is pinned by both suites

Rows 4, 5, 6, 7, 9, 12, 19, 22, 23, 24, 25 fail both T83 and T84 suites because the action machinery is shared. Neither suite can pass if the shared logic regresses.

### 5.4 Busy case asserts mutual exclusion

AC6 presses Delete while Activate is busy and Activate while Activate is busy, asserting neither opens a step. This kills TR-T84-12 and covers the shared guard.

## 6 · Limitations honestly recorded

- **TR-T84-13 is a predicted survivor:** the step's render re-checks `OFFERED[confirmingAction](account)`, but the check is redundant because every status-changing path closes the step. Documented as equivalent.
- **Per-case coverage:** 21/22 instances killed by non-canary rows. The one left is the `tasks.md` record, a static check.
- **OQ-T84-4 (COMPLIANCE's own actions ahead)** remains an owner decision for T85-T87.

## 7 · Conclusion

T84's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivor is documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 2877 / 2877 |
| **Harness (independent run)** | 23 / 24 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
