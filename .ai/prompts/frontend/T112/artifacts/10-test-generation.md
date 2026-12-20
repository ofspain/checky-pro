<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T112 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A "no receipt" absence passes because the payment never rendered | each moment first asserts the status words (REACHED). The canary kills all 11 |
| "After a refresh" passes because no refresh happened | two invoice reads are asserted at the end |
| "uuid nowhere" passes because the body carries none | the check runs only when the body carries one, and the five violating cases do. Rows 4 and 5 kill them |
| The link selector misses a link | a link anywhere in the container is caught. Rows 2 and 6-8 use different hrefs, and all are killed |
| The request count misses a receipt read | the count is taken on the fetch mock's pathname prefix. Row 3 sends through the generated client, and it is caught |

## 2 · Totals

| | |
|---|---|
| Split | AC1-AC3 11, AC4 1 = **12**; no suite change |
| Rows | 8, of which **7/7 own** were killed |
| Per-case | **12/12** |
| Whole suite | **3678/3678** |
