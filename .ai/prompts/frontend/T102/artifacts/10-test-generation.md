<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T102 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No Pay to" passes because nothing rendered | each EXPIRED case asserts the state "Expired" or the live reference first; AC4 asserts the six other labels in order |
| `not.toContain(PAY_TO)` over an empty label set | AC3's five keep-cases read "Pay to" from the same list; rows 2-6 kill them there |
| The address hidden only from the label, still in the text | the live case also asserts the address string is nowhere; rows 12 (label kept, value empty) and 13 (address in Chain) kill it |
| The clock cases pass because the fake clock never took | `at()` asserts `Date.now()` equals the set time before rendering |
| The clock cases pass because nothing reads the clock in the list | true for rows 9-10 (07 §2); rows 16-17 put the clock in the reader, and the list cases kill them |
| The "same under both clocks" case compares two nulls | it asserts the first render is not null |
| The scan passes because its pattern or stripper is dead | three sentinels: two clock reads found, one comment ignored; each file asserted longer than 1000 characters |
| "Open appears nowhere" passes because nothing rendered | each asserts "Expired" first; row 11 (EXPIRED reads Open) kills all three AC1 cases |

**No suite change.** The split is **AC1 3, AC2 6, AC3 7, AC4 2, AC5 2**.

## 2 · Totals

| | |
|---|---|
| Rows | 18: 1 canary, 17 killable |
| Result | **17 / 17 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **19 / 20** (the `tasks.md` record) |
| Named / whole | **20 / 20**; **3496 / 3496** |
