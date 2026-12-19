<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T103 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No link" passes because the row never rendered | each bad-id case asserts the bad row's reference first, the read not failed, and the valid row's link beside it; row 2 (every id linked) kills all six, row 4 (any non-empty id) the five non-empty ones, row 3 the two padded ones |
| `linksIn(bad)` is `[]` because the selector is wrong | the same `linksIn` returns the good row's link in the same case, and AC1's cases |
| The banner case now passes over the wrong set | `header a` must equal `[Invoices]` and `[Invoices, Admin]` exactly; an empty set fails it |
| The focus assertion passes because focus was already there | `select()` asserts `activeElement` is the link after `focus()`; then the detail heading after navigation, a different element |
| "That id only" passes because the detail never loaded | it asserts the detail's reference, amount and Pay to for that invoice; row 7 (every link to the first row) kills the second |
| The import scan passes on a renamed copy | it requires the exact import and forbids `isValidUuid` in both screens; row 13 kills it |
| AC4's order case passes because there is no link | it requires the children to be exactly `DL`, `A`; rows 9 and 10 kill it |

**No suite change.** The split is **AC1 3, AC2 3, AC3 8, AC4 1, AC5 2**.

## 2 · Totals

| | |
|---|---|
| Rows | 13: 1 canary, 12 killable |
| Result | **12 / 12 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **16 / 17** (the `tasks.md` record) |
| Named / whole | **17 / 17**; **3513 / 3513** |
