<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T127 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T127 — Stream reopens after renewal (`tasks.md:234`; R59, L18) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/notifications/streamReopensAfterRenewal.test.tsx` | **4 / 4 passed** |
| `vitest run src/features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx` | **10 / 10 passed** |
| `vitest run src/features/notifications/notificationsReconnectWithoutDuplicates.test.tsx` | **18 / 18 passed** |
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `vitest run` (all notification + invoice suites) | **109 files, 3896 / 3896 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T127/artifacts/07-mutation-harness.py` | **5 / 5 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3896 / 3896**, up by 4 tests from the T126 baseline of 3892, matching the new T127 suite.

## 2 · What the implementation does

T127 is a **test-only** task under OQ-T127-1 (a). No production code was added or changed.

The suite pins two renewal orderings that T126 left implicit:
- A stream 401 joins a renewal that another call (the unread list) started.
- An open stream is not reopened by a renewal elsewhere; its next open uses the new token.

The harness mutates the T126 production lines that make these behaviors possible.

### Production changes

None.

### Test changes from earlier tasks

None. The new suite is `src/features/notifications/streamReopensAfterRenewal.test.tsx`.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Stream 401 joins another call's renewal; one renewal, one reopen, new token | 1 | Strong. Holds unread 401 until stream is open; fails stream; resolves renewal; asserts counts and bearer. |
| AC2 | Open stream not reopened by renewal elsewhere; next open uses new token | 1 | Strong. List renews while stream open; asserts no reopen; then stream fails and reopens with `RENEWED`. |
| AC3 | Renewal landing after leaving reopens nothing | 1 | Strong. Leaves while renewal pending; resolves after unmount; asserts no further opens. |
| AC4 | `tasks.md` record | 1 | Structural check. |

**Total: 4 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **5 / 5 regressions killed**, all own.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Row | What it checks | Verdict |
|---|---|---|
| TR-T127-1 | Canary: no reopen after a renewal | Killed |
| TR-T127-2 | Stream renews through tab boundary, not the seam directly | Killed |
| TR-T127-3 | Token read anew on every open | Killed |
| TR-T127-4 | A list read does not reopen an already-open stream | Killed |
| TR-T127-5 | A renewal landing after leaving does not reopen | Killed |
| TR-T127-6 | A joined renewal does not reopen twice | Killed |

### 4.3 Note on TR-T127-4

Row 4 inserts code that would reopen the stream whenever a list read lands. The Phase 7 run crashed with an unguarded version of this mutant because T125 re-reads the list on every reopened 200, causing an infinite reopen loop. The harness now bounds the inserted code with `if (!dropped)`, so it only fires before the first drop. The independent run killed it cleanly.

## 5 · Notable implementation/test strengths

1. **Test-only scope preserved.** No production files were changed, satisfying OQ-T127-1 (a).
2. **Join test is realistic.** AC1 holds the initial unread read until after the stream opens, so the list's 401 starts the renewal and the stream's 401 joins it.
3. **Single renewal asserted.** AC1 counts exactly one `accessToken.renew` call despite two 401s.
4. **Open stream left alone.** AC2 proves the stream is not reopened while healthy, and that its eventual reopen carries the new token.
5. **Unmount during renewal.** AC3 resolves the renewal after navigation and asserts no new stream request.
6. **Harness targets T126 lines.** Rows mutate the boundary join, the reopen, the token read anew, and the open-stream-not-reopened behavior, confirming the tests are connected to real code.
7. **No crash on row 4.** The `if (!dropped)` guard in the mutant prevents the infinite loop that crashed Phase 7.
8. **REACHED before absence.** Each case asserts the positive state (stream open, renewal asked, etc.) before asserting absence of extra renewals/reopens.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T127 completes the renewal pinning without adding production code. The suite proves the stream joins another call's renewal, reopens once with the new token, leaves a healthy stream untouched, and does not reopen after unmount. The mutation harness killed every regression after the row 4 guard was added.

**Recommended verdict: accept the implementation/tests.**

---

| | |
|---|---|
| **Named suite** | 4 / 4 |
| **Whole suite** | 3896 / 3896 |
| **Harness (independent run)** | 5 / 5 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
