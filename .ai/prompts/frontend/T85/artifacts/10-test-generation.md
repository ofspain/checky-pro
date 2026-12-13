<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T85 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No lookup" for COMPLIANCE over a screen that rendered nothing | `compliance()` asserts the form's explanation first. Rows 3, 28 kill the matrix cases |
| "No ID form" for ADMIN over a screen that rendered nothing | asserts the lookup button first (the probe). Row 28 kills both `it.each` instances |
| "Not offered on SUSPENDED / DELETED" because nothing rendered | asserts the shown status word first. Rows 5, 6 kill each alone |
| The `json`/`text` spies cannot see a read | row 11 (`response.clone().json()`) is killed by **this case**: the prototype spy sees a clone's read |
| "Email absent" passes because the reply never arrived | the success line is asserted announced and focused first |
| The busy case's "no validation line" passes because the invalid entry never reached `submit()` | row 13 (guard moved after validation) is killed by this case alone |
| "No server text" can fail at all | not by row: the form never reads a body. A belt, recorded as such |
| The field-changed-to-B case passes because B was never typed | `typeValue` asserts the field exists; row 10 kills it alone |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 33: 1 canary, 31 regressions, 1 predicted survivor (27, OQ-T85-4) |
| Result | **31 / 31 killed**, all own; canary live; 0 broken |
| Per-case | **22 / 23** (the `tasks.md` record) |
| Named / whole | **23 / 23**; **2900 / 2900** |
