<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T86 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Not offered" over a screen that rendered nothing | each `it.each` row asserts the shown status word first; rows 2, 3 kill them |
| The COMPLIANCE order case passes over an empty list | it compares the exact two-element list after filtering to action names (the shell's "Sign out" is excluded by name); row 28 kills it alone |
| "Refusal withdrawn" and `aria-invalid` cleared, read where neither was ever set | both probed **set** first (the line and `aria-invalid="true"`); row 18 kills it |
| "Enter shows nothing while busy" passes because Enter never reached the form | `enter()` asserts the form exists, and the **idle** Enter case proves `requestSubmit()` reaches `onSubmit` (row 19 kills both) |
| "Neither opens while busy" matches a message pattern that never renders | the idle replace case asserts both messages by the same words; rows 14, 26 |
| The step-still-names-A assertion passes before the field changed | asserted **after** `typeValue(B)`; row 25 kills it in both suites |
| The 200 status words absent because the reply never landed | the success line is asserted announced and focused first |
| "No server text" can fail | not by row: no surface reads a non-200 body. A belt, as T85 |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 33: 1 canary, 31 regressions, 1 predicted survivor (27, OQ-T85-4) |
| Result | **31 / 31 killed**, all own; canary live; 0 broken; 0 disagreements |
| Per-case | **23 / 24** (the `tasks.md` record) |
| Named / whole | **24 / 24**; **2924 / 2924** |
