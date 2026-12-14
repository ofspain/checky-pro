<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T90 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Offered on" cases pass because the button rides on Assign's gate | **Found in Phase 7**, a production defect, fixed; rows 1-4 now kill them own |
| COMPLIANCE "no Remove" over a screen that could not show it | asserts no lookup (T89's lesson, applied from the start); row 24 |
| "Its own step, not Assign's" passes because neither opened | asserts Remove's message present **and** Assign's absent; rows 5, 19 |
| "Enter is Assign, never Remove" passes because no step opened | asserts Assign's message present first; row 6 |
| "Cancel returns focus to Remove" passes because focus was already there | `press` focuses Cancel itself before clicking it, so focus must **move**; row 11 |
| "Template-held role stays" asserts a list the handler built | it asserts the **second** read happened (2 reads) and the row shows its answer; rows 9, 10 |
| The refusals pass because the step never opens for anything | the trimmed/encoded case opens and confirms; row 13 |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 25: 1 canary, 22 killable, 2 equivalent (23, 25) |
| Result | **22 / 22 killed**; canary live; 0 broken |
| Per-case | **27 / 28** (the `tasks.md` record) |
| Named / whole | **28 / 28**; **3033 / 3033** |
