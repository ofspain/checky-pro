<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T122 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A case killed only by its REACHED line | **Found in Phase 7 for three cases, measured by pass 2** (rows 11-13) |
| "No warning" passes before the payment read lands | AC2 and AC6 assert the status line exactly, so the read landed. Rows 2, 3 and 7 kill them |
| The failure cases pass because the receipt failed | each asserts the region is exactly the status-failed line, which only shows after the receipt loaded. Row 6 kills them |
| The "outside the region" scan passes over nothing | it first finds the warning inside. Row 5 kills it |

## 2 · Totals

| | |
|---|---|
| Split | 2, 1, 1, 3, 2, 2, 1, 1 = **13**; no suite change |
| Rows | 13, of which **12/12** were killed over two passes |
| Per-case | **13/13** |
| Whole suite | **3802/3802** |
