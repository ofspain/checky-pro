<!-- MODEL: Claude Opus 5.5 — Phase 4 (Brief Freeze). -->

# frontend · T124 · Phase 4 — Brief Freeze

**The owner replied only "kimi done", so OQ-T124-1 and OQ-T124-2 are frozen as proposed (a).** Both stay open to override.

## 1 · Kimi's findings, checked against the source

| # | Verdict | Note |
|---|---|---|
| 2.1 (a) schedule | **accepted** | `reconnectDelay(attempt) = min(1000·2^attempt, 30000)`: 1, 2, 4, 8, 16, 30, 30 … s. **Amended:** the counter resets when a reopened stream **answers 200**, not "after a notification arrives". Those are the same moment today, but they part once FU-T124-1 lands |
| 2.2 (a) clear | **accepted, amended** | Kimi clears the line on an *arriving notification*. That ties the UI to today's backend quirk. **Frozen instead:** the reader calls an `onOpen` callback when the response is a 200 with a body, and that clears the line. Today `fetch` resolves only with the first event (00 §3), so the behaviour is the same. With FU-T124-1 it becomes immediate, with no frontend change |
| 2.3 result type | **accepted, one addition** | `'aborted' \| 'unauthorized' \| 'dropped'`. A held token absent is **`unauthorized`**, with no request made: a retry could never succeed without one, so retrying it would only loop |
| 2.4 loop in the screen | **accepted, amended** | Kimi's step 6 sets `read.kind = 'loaded'`. **That is wrong:** `read` is the *unread list's* state. If the unread read failed, an arrival would erase "could not be loaded". **Frozen:** a separate `live` state, `'live' \| 'reconnecting' \| 'stopped'`, beside `read` |
| 2.5 cancellable timer | **accepted** | A local `timer` and the `current` flag in the one effect, both cleared in its cleanup |
| 2.6 no overlap | **accepted** | A reopen is scheduled only from the previous open's *resolution*. Each open has its own controller, and cleanup aborts the live one |
| 2.7 401 stops | **accepted** | No renewal here (T127) |
| 2.8 list stays | **accepted** | |
| 2.9 T123 pins | **accepted**; Kimi's aside about `addressPoisoningWarningOnReceipt` is irrelevant | T123's no-token case also asserts `'unauthorized'` |
| 2.10 keys | **accepted** | `notifications.reconnecting: 'Reconnecting…'` and `notifications.stopped: 'Live updates have stopped.'` |
| 2.11 fake timers | **accepted, narrowed** | Only `setTimeout` and `clearTimeout` are faked. The suite settles on `setImmediate`, so stream reads and React commits still run |
| 2.12 REACHED | **accepted** | |

## 2 · Frozen decisions

- **D1 (reader):** `openNotificationStream(onNotification, signal, onOpen?)` resolves to a `StreamEnd`:
  - `aborted` if the signal is aborted at exit;
  - `unauthorized` on a 401 or no token;
  - `dropped` otherwise (any other status, no body, a rejection, a read error or a clean end).
- **D2 (schedule):** `reconnectDelay`, as in 2.1.
- **D3 (screen):**
  - `live` starts as `'live'`;
  - `dropped` → `'reconnecting'`, then a reopen after `reconnectDelay(attempt++)`;
  - `onOpen` → `'live'` and `attempt = 0`;
  - `unauthorized` → `'stopped'`, with no reopen;
  - `aborted` → nothing.
- **D4 (lines):** inside the `StatusRegion`, after the unread lines:
  - "Reconnecting…" when `reconnecting`;
  - "Live updates have stopped." when `stopped`.
- **D5 (cleanup):** `current = false`, `clearTimeout`, and abort the live controller.
- **AC1-AC7** as in 01, with the amendments above.
