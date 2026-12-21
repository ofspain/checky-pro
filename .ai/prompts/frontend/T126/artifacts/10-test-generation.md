<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T126 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A swallow measured by exit code alone | **Found in Phase 7 and fixed**: the case listens for `unhandledRejection`. Row 11 |
| The 1 s case passes because nothing advanced the schedule | **Found in Phase 7 and fixed**: two backoffs come first. Row 14 |
| "One renewal" passes because only one 401 happened | it asserts both the stream and list 401s first. Row 2 |
| "Reopened at once" passes because time advanced | **no timer is advanced** before the assertion. Row 4 |
| "No tight loop" passes because nothing was refused | it asserts the renewal and reopen first, then 999 ms. Row 5 |
| "Leaving reopens nothing" passes because no renewal was pending | it holds the renewal, asserts the open, leaves, then lands it. Row 8 |
| The URL loop passes over no opens | it asserts four opens first. Rows 12 and 13 |

## 2 · Totals

| | |
|---|---|
| Split | AC1 1, AC2 4, AC3 1, AC4 1, AC5 2, AC6 1 = **10** |
| Rows | 13 after Kimi removed stale row 6: the canary and **12/12** regular rows killed |
| Per-case | **10/10** |
| Whole suite | **3892/3892** |
