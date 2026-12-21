<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T124 · Phase 6 — Test Implementation

`features/notifications/streamDropShowsReconnectingState.test.tsx` has **25 cases**. The drops are the measured ones
(00 §3): a `read()` rejection after an event, a 502 and a 401. Only `setTimeout` and `clearTimeout` are faked, and the
suite settles on `setImmediate`.

| AC | Cases | What |
|---|---|---|
| AC1 (D1, D2) | 10 | the measured drop (open, the event, then dropped); a clean end; a 502, a 503, a body-less 200 and a rejected fetch are dropped and never open; a 401 is unauthorized; an abort while reading, and one before the response, are aborted; the schedule table |
| AC2 (D3, D4) | 3 | the measured drop shows the line in the region and the list stays; a failed unread read and a drop say both; a reopen dropped again keeps the line |
| AC3 (D2, D3) | 4 | each reopen at 1, 2, 4, 8, 16, 30 and 30 s, and not 1 ms before; each reopen reads the token anew; an open reopened stream is not reopened; nothing reopens while a stream is open |
| AC4 (D3) | 3 | clears on the reopened 200 and the next arrival lands; does not clear while the reopen is in flight; a 200 resets the schedule to 1 s |
| AC5 (D3) | 2 | a 401 on the first open stops with no retry; a 401 on a reopen replaces the reconnecting line |
| AC6 (D5) | 2 | leaving during a backoff, no reopen ever; leaving an open stream aborts it and schedules nothing |
| AC7 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 25/25 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3864/3864** over 106 files (3839 + 25) |
