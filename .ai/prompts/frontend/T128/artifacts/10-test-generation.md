<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T128 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC2 passes because the route sent the visitor home | it asserts the invoices heading and one list read first |
| AC2 passes because the foreign row is malformed in some other way | with the owner check removed (row 1) the same rows are listed |
| AC3 passes because the row's owner differs from the bad `sub` | the row's owner **is** that `sub`; rows 8 and 9 list it |
| AC3's empty list passes for another reason | row 6 shows "No invoices yet." instead |
| AC4's late response passes because it never landed | row 7 lists it |
| The id check never ran on a list | fails at line 192 when the id is shown (09 §2) |

No case was added.

## 2 · Totals

| | |
|---|---|
| Split | 1 + 8 + 5 + 3 + 1 = **18**, and 2 in T30's guard |
| Rows | **13/13** and the canary (mine, and Kimi's independent run) |
| Per-case | **18/18**, one of them by the hand measurement in 09 |
| Whole suite | **3916/3916** |
