<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T95 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the fifty-ninth copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T94's). Every anchor was asserted to match exactly once before the file was written, and re-checked
after it was loaded.

| Pass | Suite | Rows | Result |
|---|---|---|---|
| 1 (`…-pass1.txt`) | 40 cases | 37 | canary killed; 30 killed own; 4 and 19 survived as predicted; **3 DISAGREEMENTS**: 5, 35, 37 |
| 2 (`…-pass2-row5/35/37.txt`) | 41 | 5, 35, 37 | all **killed own** |
| 3 (`…-pass3-final-suite.txt`) | 41 (final) | 37 | baseline 0 / 3189; canary killed; **34 / 34 killed own**; 4 and 19 survived as predicted; 0 broken; **0 disagreements** |
| 4 (`…-pass4-row38..43.txt`) | 41 | 38-43 | all **killed own** |

**Totals:** 43 rows: 1 canary, 40 killable (**40 / 40 killed**), 2 equivalent.

**The two equivalent rows:**
- **Row 4 (the sort in `openStep` dropped):** the chosen roles are filtered from `roleNames`, which is already in
  code-unit order. The sort is kept anyway, because it is the brief's stated order (D5) and would hold if the parent's
  order changed.
- **Row 19 (a 401 scored as failed):** the session boundary has already replaced the screen, as in T94's row 11.

## 2 · What the three disagreements found

| Row | What was never measured | Now |
|---|---|---|
| 5: a checked role the list no longer holds is still sent | no case confirmed again after a 404 re-read had dropped a checked role | the 404 case creates again and pins the second body to `['USER']` |
| 35: an earlier outcome stays when a new attempt is refused | no refusal ever followed an outcome | its own case: a 409, then an empty name; the conflict line is gone |
| 37: the outcome names the field, not the snapshot | the snapshot case compared the BODY, never the line | that case also asserts the created line names `SUPPORT` |

The test edits were committed before any re-run (`5bcd1ba3`).

## 3 · Per-case audit of the final suite (canary excluded)

**38 / 41** cases are killed by a non-canary row. The audit after pass 3 found eight cases no row killed, and pass 4
added rows for six of them:

| Row | Case it now kills |
|---|---|
| 38 | COMPLIANCE's |
| 39 | the empty name |
| 40 | 64 characters (`roleName.ts`, shared) |
| 41 | the checks surviving a re-read. The mutant clears them on every new `roleNames` array, which the parent builds on every render |
| 42 | ADMIN's arrival (none checked) |
| 43 | the key leak |

**The three cases still not killed:**
- **Markup in a role name:** every route to markup leaves the primitive layer (`dangerouslySetInnerHTML` on a bare
  element), which `screensRenderThroughDesignSystemPrimitivesOnly` refuses before this suite runs.
- **The 401 case:** the boundary decides it, and row 19 is equivalent.
- **The `tasks.md` record.**

## 4 · Gates

Named **41 / 41**; whole **3189 / 3189**, 79 files; `tsc` 0; `oxlint` 0.
