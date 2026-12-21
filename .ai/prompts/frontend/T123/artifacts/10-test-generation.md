<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T123 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Delivers nothing" on a non-200 passes because the body was empty | **Found in Phase 7 and fixed**: each body is a valid event. Row 37 kills both cases |
| A bearer assertion reached only through a broken read | **Found in Phase 7 and fixed**: the row 28 replacement fails that case alone |
| The drop cases pass because the stream died | each sends a live event afterwards, which must land. Row 34 (bad JSON ends the stream) kills it |
| The split-character case passes with no multi-byte character | it first finds the three-byte "…" in the bytes. Row 19 kills it |
| The arrival-before-list case passes because the list never landed | it asserts the merged list after `land`. Rows 4 and 5 kill it |
| The one-file `fetch` scan passes over an empty tree | it first asserts more than 50 files. Row 23 kills it |
| The abort case passes on a missing signal | it first asserts the signal is not yet aborted. Row 9 kills it |

## 2 · Totals

| | |
|---|---|
| Split | AC1 7, AC2 4, AC3 17, AC4 4, AC5 1, AC6 1, AC7 1 = **35** |
| Rows | 37, of which **36/36** were killed over three passes |
| Per-case | **35/35** |
| Whole suite | **3839/3839** |
