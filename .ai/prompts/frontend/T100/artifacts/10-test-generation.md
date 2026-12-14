<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T100 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| The no-shortfall cases pass because nothing rendered | each asserts the State and the Amount first, and an empty live region |
| `not.toContain(SHORT)` over an empty label set | `labels()` reads the one field list, and each case asserts a value from it first. Row 1 (canary) and 2-9 show the same set holds Short by when it should |
| "Nothing is sent" passes because the route never mounted | each asserts the heading and the not-found line first; row 11 (send every id) kills all seven |
| The space cases never reach the trim check | measured: react-router decodes `%20` to a space (05 §2.4); row 10 kills both |
| The 404 case passes on any failure | row 12 (404 → failed) kills it, and row 29 (any refusal → not-found) kills 403 and 500 |
| The payments-failure cases pass because the invoice failed too | each asserts the Amount and State rendered; row 13 (payments failure fails the screen) kills them |
| The exact cases pass with a float | rows 4 and 23; values recomputed in Python `Decimal` (05 §3) |
| The 401 case | asserts where the screen goes; rows 24 and 39 show the early returns are equivalent, as known |

**No suite change.** The case split in 06 is corrected in 09: **7/10/19/50/3**.

## 2 · Totals

| | |
|---|---|
| Rows | 40: 1 canary, 36 killable, 3 equivalent (24, 35, 39) |
| Result | **36 / 36 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **85 / 89** |
| Named / whole | **89 / 89**; **3449 / 3449** |
