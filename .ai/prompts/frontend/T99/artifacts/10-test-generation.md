<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T99 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| The spy cases pass because the spies are inert | the SENTINEL makes a converted slice and a `Number.parseInt` call and asserts both are recorded; row 8 (a neutral `Number(amount)`) is killed by all three spy cases |
| The spy cases pass because the render never reached the amount | each asserts one amount rendered before asserting no calls |
| Wrapping `Number` breaks the code it watches | the sentinel asserts `Number.isInteger` still works and `Number` is restored; the reader's `Number.isInteger(tokenDecimals)` ran under the wrap in every spy case |
| The scan passes because it reads nothing | it asserts each scanned file names `amount` first; rows 2-6, 8, 11 and 12 kill it |
| The reach case passes on an empty walk | it equals a three-file list, and row 10 (a fourth module) kills it |
| A negative rule passes on everything | the SENTINEL flags each of the five shapes and is silent on the same text in a comment and in a string; six legal shapes pass; `${…}` arithmetic is still seen |
| The JSON-number cases pass because no digits were ever present | each first asserts the raw body holds the unquoted literal, then that the could-not-load line is shown |
| The `0.3` case | measures nothing a float mutant can fail (07 §3); kept as the stated example |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 12: 1 canary, 10 killable, 1 legal survivor (9) |
| Result | **10 / 10 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **20 / 26** |
| Named / whole | **26 / 26**; **3360 / 3360** |
