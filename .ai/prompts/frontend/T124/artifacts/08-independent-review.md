<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T124 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T124 — Reconnecting state (`tasks.md:231`; R35) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `vitest run` (all notification + invoice suites) | **106 files, 3864 / 3864 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T124/artifacts/07-mutation-harness.py` | **24 / 24 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3864 / 3864**, up by 25 tests from the T123 baseline of 3839, matching the new T124 suite.

## 2 · What the implementation does

T124 layers reconnection behavior on top of T123's notification stream.

### Production changes

- **`frontend/src/features/notifications/notificationStream.ts`**:
  - Added `StreamEnd = 'aborted' | 'unauthorized' | 'dropped'` return type.
  - Added `reconnectDelay(attempt)` returning 1 s, 2 s, 4 s, 8 s, 16 s, then 30 s.
  - `openNotificationStream` now returns `'unauthorized'` for 401 or no token, `'dropped'` for other non-200, missing body, `fetch`/read errors, or clean end, and `'aborted'` when the signal caused the exit.
  - Added an optional `onOpen` callback that fires after a 200 response is received, used by the screen to clear reconnecting state.
- **`frontend/src/features/notifications/NotificationsScreen.tsx`**:
  - Added `Live` state (`'live' | 'reconnecting' | 'stopped'`) separate from the unread-list state.
  - Runs a `connect()` loop: each call to `openNotificationStream` resolves, then a dropped stream schedules the next reopen via `setTimeout(reconnectDelay(attempt))`.
  - Resets `attempt` to 0 and sets `live = 'live'` on `onOpen`.
  - Sets `live = 'stopped'` on `'unauthorized'`.
  - Cleanup on unmount sets `current = false`, clears the pending timeout, and aborts the current stream controller.
  - Renders `notifications.reconnecting` and `notifications.stopped` lines inside `StatusRegion`; the `EntryList` stays visible.
- **`frontend/src/i18n/catalogue.ts`** — added `notifications.reconnecting` and `notifications.stopped`.
- **`frontend/src/features/notifications/notificationArrivesInList.test.tsx`** (T123) — updated the 401/503 direct-call cases and the no-token case to assert the new `StreamEnd` return values.

### Test changes from earlier tasks

Only T123's AC4 return-value assertions were updated as a consequence of the new `StreamEnd` type. No other earlier suite was changed.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Reader reports end result and schedule | 7 | Strong. Covers drop after event, clean end, 502/503, no body, rejected fetch, 401, abort before/during read, and `reconnectDelay` values. |
| AC2 | Drop shows "Reconnecting…" in status region; list stays | 3 | Strong. Measured drop, combined failed read + drop, repeated drop keeps state. |
| AC3 | One reopen at a time on schedule, token read anew | 4 | Strong. Delays pinned to the millisecond, token refresh, no reopen while open, no extra open on long wait. |
| AC4 | Line clears when reopened stream answers 200; schedule resets | 3 | Strong. Clears on 200, does not clear on request send, next drop restarts at 1 s. |
| AC5 | 401 stops reconnecting | 2 | Strong. First open and reopen both show stopped and never retry. |
| AC6 | Leaving cancels timer / aborts open stream | 2 | Strong. No reopen after navigate, signal aborted and no scheduled retry. |
| AC7 | `tasks.md` record | 1 | Structural check. |

**Total: 25 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **24 / 24 regressions killed**, all own.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| End-result classification | TR-T124-2 to 8, 24 | All killed |
| Schedule | TR-T124-9 to 12, 17, 20 | All killed |
| State clearing / 200 / 401 | TR-T124-13, 14, 18, 19, 22 | All killed |
| UI line / drop shown | TR-T124-16, 23 | All killed |
| Token refresh | TR-T124-21 | Killed |
| Cleanup | TR-T124-15, 25 | All killed |

### 4.3 Notable rows

- **TR-T124-20 (drop also reopens at once):** originally survived in pass 1 because the test queue threw when empty, causing an infinite microtask loop. The fixture was fixed to fall back to a stream that stays open; this row now kills 12 cases.
- **TR-T124-4 / TR-T124-5 (onOpen):** killed by direct and screen-level tests, ensuring `onOpen` is called only on a 200 response.
- **TR-T124-21 (token read once per module):** killed by the case that changes the token between the first open and the reopen.
- **TR-T124-25 (leaving does not abort the open stream):** killed by both T123 and T124 leave cases.

## 5 · Notable implementation strengths

1. **Single-open invariant.** A new `openNotificationStream` call is only made after the previous one resolves, so no two streams are ever open.
2. **Clean separation of concerns.** The reader reports *how* it ended; the screen owns the retry loop, schedule, and UI state.
3. **Token read anew each reopen.** `openNotificationStream` reads `accessToken.current()` every call, so a token refresh is picked up on the next attempt.
4. **Unmount safety.** The effect cleanup sets `current = false`, clears the timeout, and aborts the current controller. No state is set after unmount.
5. **Schedule pinned exactly.** `reconnectDelay` is a pure function and is tested independently; fake timers drive the screen behavior.
6. **State reset on 200.** `onOpen` resets the backoff attempt and clears the reconnecting line as soon as a reopened stream answers 200.
7. **401 terminal.** The screen stops retrying on `'unauthorized'` and shows the stopped line, leaving renewal to T127.
8. **List persists.** The `EntryList` is rendered independently of `live` state, so existing notifications remain visible during reconnection.
9. **Status-region announcement.** Both reconnecting and stopped lines live in `StatusRegion`, so they are announced.
10. **Vacuity fixes incorporated.** The Phase 7 audit fixed the empty-queue fixture and strengthened 401/503 body cases; the independent harness confirms all rows kill.

## 6 · Deviations from the frozen brief

None observed.

### 6.1 Implementation note: clearing on 200 via `onOpen`

The Phase 3 design challenge suggested clearing the reconnecting state when a notification arrives. The implementation instead passes an `onOpen` callback that fires once `openNotificationStream` sees a 200 response. This still satisfies AC4 ("The state clears when the reopened stream answers 200") and is arguably more precise, because it does not require waiting for an event. In practice, the backend's headers-on-first-event behavior means the two moments are close, but the code observes status 200 directly.

## 7 · Conclusion

T124 correctly implements the reconnecting state. The reader reports its end, the screen retries with exponential backoff, a 401 stops retrying, and leaving the screen cancels all pending work. The mutation harness killed every regression, and the whole suite remains green.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 25 / 25 |
| **Whole suite** | 3864 / 3864 |
| **Harness (independent run)** | 24 / 24 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
