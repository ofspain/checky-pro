<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T104 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A negative passes because the form never rendered | `arriveAtForm` asserts the form and its submit button before any case acts on them. Row 54 (form only on a failed list) kills 42 cases |
| "Focus stayed" passes against mount focus | `submit()` focuses the button before clicking. The AC6 case asserts focus is ON the submit, not merely off the heading. Row 32 kills it |
| "No announcement" passes over a region holding a list line | the default list is loaded, so the region starts empty. AC6 asserts the empty-list and failed-list lines exactly |
| "No server word" passes because the 400 was never handled | the case asserts all six marks and the not-created line first. Rows 18 and 27 kill it |
| The key-leak scan passes over an empty form | AC7 asserts six marks and the not-created line are showing before it scans. Row 55 kills it |
| The 401 absence is vacuous | yes, after the boundary hands off ([[non-ok-bodies-and-401-absences]]): row 24 is recorded as equivalent. What the case DOES measure is the hand-off itself, which row 53 (no boundary) kills |
| The copy cases read the catalogue, so a copy change passes | the frozen-copy case pins D5-D7 word for word. Row 46 kills it |
| The scan matches its own comments | the scan strips block and line comments first ([[scans-must-strip-comments]]). Row 52 kills it |

## 2 · Split, measured

**AC1 5, AC2 24, AC3 18, AC4 16, AC5 2, AC6 4, AC7 2 = 71** (`vitest --reporter=verbose`). AC3 gained the
frozen-copy case at e5d8df3b.

## 3 · Totals

| | |
|---|---|
| Rows | 55: 1 canary, 52 killable, 2 equivalent (20, 24) |
| Result | **52/52 killed own**; canary killed; 0 broken; 0 disagreements. Rows 53 (replacement) and 55 were measured alone |
| Per-case | **68/71**. Unreached: `"1"` at 18, `""` refused, `"٣"` refused (07 §3) |
| Named / whole | **71/71**; **3587/3587** |
