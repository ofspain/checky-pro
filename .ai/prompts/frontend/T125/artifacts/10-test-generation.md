<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T125 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Listed once" passes because the second copy never came | each pair case first asserts the first copy is shown, then delivers the second. Rows 6-8 kill them |
| "Missed below the arrival" passes because the arrival never landed | it asserts the arrival on top before the re-read lands. Rows 4 and 9 kill it |
| "No re-read on the first open" passes because no time passed | it advances 120 s. Row 2 kills it |
| "A failed reopen reads nothing" passes because nothing reopened | it asserts the second open first. Row 2 kills it |
| A failed re-read case passes because no re-read happened | it asserts 2 reads first. Rows 11 and 12 kill them |
| An AC6 case | **cannot fail** with its guard removed (09, measured). Not added |

## 2 · Totals

| | |
|---|---|
| Split | AC1 4, AC2 3, AC3 4, AC4 1, AC5 5, AC7 1 = **18** |
| Rows | 15, of which **14/14** were killed |
| Per-case | **18/18** |
| Whole suite | **3882/3882** |
