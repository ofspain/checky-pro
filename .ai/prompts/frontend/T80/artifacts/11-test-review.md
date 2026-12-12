<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T80 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyRevokeCallsDeleteAfterConfirm.test.tsx` | **11 / 11 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2783 / 2783 passed**, 64 files |
| `python3 -I .ai/prompts/frontend/T80/artifacts/07-mutation-harness.py` | **16 / 16 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It re-ran the harness, hunted for vacuity, and recorded four observations.

### 2.1 Items recorded

| Item | Verdict |
|---|---|
| AC5's negatives over a screen that never reached 401 | Covered — the case asserts `sessionEnded` first, and TR-T80-4 proves the "no GET after DELETE" assertion can fail |
| "One refresh" counted from the wrong point | Covered — `after()` counts from the first DELETE; TR-T80-9, -10, -11 kill the counting mistakes |
| Focus on a holder with the wrong text | Covered — AC7 asserts the focused element's text equals the line |
| Busy state never shown because the case never held | Covered — AC6 holds the DELETE forever and asserts busy is absent before confirm |

### 2.2 Why no suite change was needed

None of the observations expose a falsifiable gap. The existing cases already prevent the only dangerous behaviours.

## 3 · The test manifest

The named suite contains **11 vitest tests** across **8 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 1 | One DELETE sent for the confirmed key, with bearer |
| AC2 | 1 | 204 → `revokedMessage`, one refresh, key shows revoked and loses Revoke |
| AC3 | 1 | 404 → `revokeNotFoundMessage`, no server text, one refresh |
| AC4 | 1 | 500/403/unexpected 200/transport → `revokeFailedMessage`, one refresh, key still active |
| AC5 | 1 | 401 → no revoke line, no refresh, boundary signs out |
| AC6 | 2 | In-flight key's Revoke busy and opens nothing; other keys work; busy clears on settle |
| AC7 | 2 | Focus on outcome holder; later outcome replaces earlier line and clears on new step |
| AC8 | 2 | Catalogue keys rendered through `t()`; census row present; T79 cited |

## 4 · Harness review

### 4.1 16 of 16 regressions killed

Phase 10's run is clean. Row families:

- **Gate/call (TR-T80-2, -3, -17):** failure/404 reported as success, wrong key sent, DELETE sent from elsewhere.
- **Outcome lines (TR-T80-4 to -8):** 401 reported as failure, no message, wrong line for status, success line missing prefix, 404 line mixed with failure line.
- **Refresh (TR-T80-9 to -11):** no refresh, original "refresh only on 204", two refreshes.
- **Busy state (TR-T80-12 to -14):** not marked busy, busy still opens step, busy never cleared.
- **Focus/line lifecycle (TR-T80-15, -16):** focus not moved, new step does not clear old outcome.

### 4.2 The canary is live

TR-T80-1 makes the key view never render. AC2 and AC7 fail, proving the instrument is not inert.

### 4.3 No survivors and no broken rows

The harness reports 0 survivors and 0 broken. All disagreements are none.

## 5 · Notable test-design strengths

### 5.1 Every negative is anchored

AC5 first asserts the sign-in screen's `sessionEnded` text appears, so a test that never reached 401 would not pass by accident. The "no GET after DELETE" assertion is also anchored by the `DELETE` recorded by `revokeTwin`.

### 5.2 Refresh counting is precise

`after('GET')` counts GETs that occur after the first DELETE. This lets AC2-AC4 share the same "exactly one refresh" assertion while testing different statuses.

### 5.3 Focus assertions are concrete

AC7 asserts `document.activeElement` is the holder, its `tabindex` is `-1`, and its text equals the outcome line. A focus move to the wrong element would fail.

### 5.4 Busy is tested in both directions

AC6 asserts the busy key's Revoke cannot reopen the step, and that another key's Revoke still works. A global busy lock would fail the second assertion.

## 6 · Limitations honestly recorded

- **Whole-suite flake.** The first independent whole-suite run in Phase 8 had 2 unrelated failures in `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx`; the rerun was green. This is carried as an uncaptured flake.
- **AC5 depends on renewal failing quickly in jsdom.** The test waits 300 ms for the boundary to sign out; this was measured before the case was written.
- **Line may be read twice.** Announcement plus focus is accepted at the freeze.

## 7 · Conclusion

T80's suite is rigorous and fully audited. Every regression is killed by the named suite, the canary is live, and the suite honestly records its environmental limits. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **Whole suite** | 2783 / 2783 |
| **Harness (independent run)** | 16 / 16 killed (all own; two also by T79), canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
