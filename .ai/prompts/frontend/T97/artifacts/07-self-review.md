<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T97 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixty-first copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T96's). Every anchor was asserted to match exactly once, and re-checked after the file was loaded.

| Pass | Suite | Rows | Result |
|---|---|---|---|
| 1 (`…-pass1.txt`) | 46 cases | 42 | baseline 0 / 3268; canary killed; 40 killed own; 9 survived as predicted; **1 DISAGREEMENT: 42** |
| 2 (`…-pass2-row42/43.txt`) | 47 (final) | 42, 43 | both **killed own** |

**Totals:** 43 rows: 1 canary, 41 killable (**41 / 41 killed**), 1 equivalent.

**The equivalent row, 9:** a 401 scored as could-not-load. The boundary has already replaced the screen, as T94's row
11, T95's row 19 and T96's row 17.

Pass 1 was not repeated in full on the final suite. The only change was one added case, and adding a case cannot turn a
kill into a survivor. Rows 42 and 43 ran against the final suite.

## 2 · What the disagreement found

**Row 42: a stale TRANSPORT failure lands.** The stale-read case let an older read SUCCEED late, never FAIL late, so
the generation check on the rejection path went unmeasured. A new case holds the first read, lands a newer page, then
fails the old one, and asserts the newer page stays with no could-not-load line (`5e36129f`, committed before the
re-run).

## 3 · Per-case audit of the final suite (canary excluded)

**44 / 47** cases are killed by a non-canary row. Pass 2's row 43 (a catalogue audit word naming an account state) kills
the L4 words case. It is also killed by `identityErrorsIndistinguishableAcrossAccountStates`, which scans the whole
catalogue, so it has a second net.

**The three cases not killed:**
- **MERCHANT never reaching the admin area.** `AdminRoute` decides that (T81); every mutant of it is T81's, and its
  suite measures it. The case is kept as T97's statement of R27's third clause.
- **The 401 case:** the boundary decides it, and row 9 is equivalent.
- **The `tasks.md` record.**

The markup case is killed only by row 3 (ADMIN not offered), which proves nothing about markup. As in T95, every route
to markup leaves the primitive layer, and the design-system suite refuses that first.

## 4 · Gates

Named **47 / 47**; whole **3269 / 3269**, 81 files; `tsc` 0; `oxlint` 0.
