<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T96 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixtieth copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T95's). Every anchor was asserted to match exactly once before the file was written, and re-checked
after it was loaded.

| Pass | Suite | Rows | Result |
|---|---|---|---|
| 1 (`…-pass1-final-suite.txt`) | 33 cases (final) | 37 | baseline 0 / 3222; canary killed; **35 / 35 killed own**; 17 survived as predicted; 0 broken; **0 disagreements** |

**Totals:** 37 rows: 1 canary, 35 killable, 1 equivalent.

**The equivalent row, 17:** a 401 setting the could-not-load state. The session boundary has already replaced the
screen, as T94's row 11 and T95's row 19.

The first run had no disagreements, the first since T93. The two lessons T94 recorded were applied from the start:
- **The 202 case:** the suite measures "only a 200 is read" with a 202 carrying an array, because a 500's body never
  reaches `data`.
- **The 401 case:** it asserts the boundary's outcome rather than an absence.

T95's lessons were applied from the start too:
- **Row 36 (two reads on arrival):** it is a first-pass row, not a pass-2 one.
- **Row 37 (a misspelled key):** likewise, a first-pass row.

## 2 · Per-case audit (canary excluded)

**31 / 33** cases are killed by a non-canary row. The two that are not:
- **The 401 case:** the boundary decides it, and row 17 is equivalent.
- **The `tasks.md` record.**

**Cases killed by exactly one row**, each by a row aimed at it:

| Case | Row |
|---|---|
| COMPLIANCE's | 2 |
| 403 and 500 | 34, the could-not-load line (the status branch has no other observable) |
| the key leak | 37 |

No pass 2 was needed.

## 3 · Also found while wiring it

T95's suite had passed on a template read its `serve` silently failed (it throws on an unexpected request). It is now
answered `[]` (05 §Fallout). This is the 401-absence lesson's cousin: a failing call that no assertion looks at is
indistinguishable from a working one.

## 4 · Gates

Named **33 / 33**; whole **3222 / 3222**, 80 files; `tsc` 0; `oxlint` 0.
