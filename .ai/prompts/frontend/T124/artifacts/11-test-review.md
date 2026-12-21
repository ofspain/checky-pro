<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T124 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T124 — Reconnecting state (`tasks.md:231`; R35) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3864 / 3864 passed**, 106 files |

## 2 · Test suite summary

The named suite is `src/features/notifications/streamDropShowsReconnectingState.test.tsx`:

- **25 vitest tests** across **7 ACs**.
- **25 mutation-harness rows**: 1 canary, 24 killable.
- Phase 10 reports **24 / 24 killable killed**, 0 survivors, 0 broken, 0 disagreements.
- Phase 7 fixed one vacuity issue: the test queue now falls back to an open stream instead of throwing when empty.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Reader reports end result and schedule values | 10 | Very strong. Covers drop after event, clean end, 502, 503, no body, rejected fetch, 401, abort during/before response, and `reconnectDelay` values. |
| AC2 | Drop shows "Reconnecting…"; list stays | 3 | Strong. Measured drop, combined failed read + drop, repeated drop. |
| AC3 | One reopen at a time on schedule, token read anew | 4 | Strong. Delays pinned, token refresh, no reopen while open, no extra open after long wait. |
| AC4 | Line clears when reopened stream answers 200; schedule resets | 3 | Strong. Clears on 200, does not clear on request send, next drop restarts at 1 s. |
| AC5 | 401 stops reconnecting | 2 | Strong. First open and reopen both stop and never retry. |
| AC6 | Leaving cancels timer / aborts open stream | 2 | Strong. No reopen after navigate, signal aborted and no scheduled retry. |
| AC7 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| Fixture that throws, turning a mutant into a hang | Fixed: queue falls back to an open stream. Row 20 is now killed by 12 cases. |
| "Not before the delay" passes because nothing reopens | Each step asserts the reopen **at** the delay. Rows 1 and 17 kill it. |
| "Does not clear while reopen is in flight" passes because reopen never went out | First asserts second open, then lands it and asserts line clears. Row 22 kills it. |
| "No reopen after leaving" passes because screen was never backing off | First asserts reconnecting line. Row 15 kills it. |
| "Never retries after 401" passes because no time passed | Advances 120 s. Row 14 kills it. |
| "Leaving aborts" passes on missing signal | First asserts signal is not aborted. Row 25 kills it. |
| "Token-anew" passes because only one open made | First asserts second open exists. Row 21 kills it. |

## 5 · Quality observations

### Strengths

1. **Fake timers drive the schedule.** The suite uses `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })` and `vi.advanceTimersByTimeAsync`, so no real waits are asserted.
2. **Delay assertions are precise.** AC3 advances to `delay - 1` ms, asserts no reopen, then advances 1 ms and asserts the reopen.
3. **Controllable stream helper reused.** `send`, `end`, and `fail` cover the measured drop signatures: 502, `read()` rejection, and clean end.
4. **Token refresh tested directly.** AC3 changes the in-memory token between the initial open and the reopen and asserts the second request carries the new bearer.
5. **No-overlap tested.** AC3 proves a held-open stream is not reopened, and that a drop is followed by exactly one reopen.
6. **State clearing tested pessimistically.** AC4 proves the line does **not** clear when the request is merely in flight; it clears only after the response lands.
7. **Schedule reset on 200.** AC4 drops a reopened stream and asserts the next reopen waits 1 s again, not the previous backoff.
8. **Unmount coverage.** AC6 covers both leaving during backoff and leaving while a stream is open, asserting no further requests.
9. **Direct reader tests for classification.** AC1 calls `openNotificationStream` directly with controlled responses, so the return-value logic is tested independently of the screen.
10. **REACHED before absence.** Every negative assertion is preceded by a positive reach assertion (signal not aborted, line visible, reopen count reached, etc.).

### Minor notes (no action required)

1. The suite uses `setImmediate` in `settle()`; this is consistent with other frontend suites and is sufficient here.
2. Row 24 (caught rejection read as an abort) and row 25 (leaving does not abort) were added in pass 2 to cover cases the audit found unreached.
3. The `tasks.md` record case is structural and not mutation-tested.

## 6 · Conclusion

T124's test suite is precise, vacuity-free, and green. It validates the stream-end classification, the exponential backoff schedule, the reconnecting and stopped UI states, the 200-clear behavior, the 401 terminal behavior, and the unmount cleanup. The mutation harness killed every killable regression, and the whole suite remains at **3864 / 3864**.

**Recommended verdict: approve the tests for T124.**

---

| | |
|---|---|
| **Named suite** | 25 / 25 |
| **Whole suite** | 3864 / 3864 |
| **Harness (Phase 10 reported)** | 24 / 24 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
