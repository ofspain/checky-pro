<!-- MODEL: Claude Opus 5.5 — Phase 4 (Brief Freeze). -->

# frontend · T127 · Phase 4 — Brief Freeze

**The owner replied only "kimi done", so OQ-T127-1 is frozen as proposed (a): test only.** It stays open to override.

## 1 · Kimi's findings, checked against the source

| # | Verdict | Note |
|---|---|---|
| 2.1 (a) | **accepted** | |
| 2.2 the AC1 sequence | **accepted, one step corrected** | Kimi's step 4, "fail the stream", gives `dropped`, not a 401, so nothing joins. **Frozen:** the list's 401 starts a held renewal; the open stream then fails; its 1 s reopen gets the **401**, which joins. One renewal; on landing, **one** reopen with `Bearer RENEWED`, and the list re-sent with it |
| 2.3 AC2 | **accepted** | |
| 2.4 an own AC3 case | **accepted** | the stream joins another call's held renewal, the screen is left, and the renewal lands: no open |
| 2.5 the seam | **accepted** | |
| 2.6 rows | **three accepted, one replaced** | Accepted: the seam not the boundary; no `connect()` after renewal; a cached token. **Replaced:** Kimi puts `abort()` + `connect()` "inside the renewal handler". That handler runs **only on the stream's own 401**, and a renewal by another call never reaches it, so the row could not reach AC2. AC2 has **no production line**: by design, nothing reopens an open stream. **Its mutant must add a reopen path.** The row: a list read that lands aborts and reopens the stream. That is exactly what a renewal-triggered list re-send would do |
| 2.7 | **accepted** | |

## 2 · Frozen decisions

- **D1:** no production change.
- **AC1-AC4:** as 01 and 2.2-2.4 above.
