<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T98 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixty-second copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T97's). Every anchor was asserted to match exactly once. `REVERT_PATHS` is `frontend/src`, so no row
touches `libs/`. The generated client is held by `generatedClientCompiles`' byte-for-byte case instead.

| Pass | Rows | Result |
|---|---|---|
| 1 (`…-pass1.txt`) | 47 | baseline 0 / 3334; canary killed; **45 killed own**; 10 and 11 survived as predicted; **0 disagreements**, 0 broken |
| 2 (`…-pass2-row48.txt`) | 48 | **killed own** |

**Totals:** 48 rows: 1 canary, 45 killable at pass 1 plus 1 at pass 2 (**46 / 46 killed**), 2 equivalent.

**The two equivalent rows:**
- **Row 10:** a 401 shown as could-not-load. The boundary has already replaced the screen, as in T94-T97.
- **Row 11:** a read landing after unmount is applied. React 19 drops a state set on an unmounted component without a
  warning, so nothing observable changes. The `current` flag is kept because it states the intent; it cannot be
  measured.

## 2 · Before the run

**The scaler had a dead branch** (`decimals === 0`). The general path returns the whole number for zero decimals, so a
row removing it could only have survived. It was removed and committed before the harness was built (`2540e7c7`).

## 3 · Per-case audit (canary excluded)

**61 / 63** cases are killed by a non-canary row. Pass 2's row 48 (a misspelled key) kills the key-leak case.

**The two cases not killed:**
- **The L6 source scan** (the screen calls `createPaymentsApi` with a literal path). No production mutant can keep the
  types while swapping the client. Its subject is the source text, as T97's `tasks.md` case is.
- **The `tasks.md` record.**

**Cases killed by one row only:**
- **The markup case** (row 40): primitives refuse markup first, as in T95/T97.
- **The "pending" words case** (row 46).
- **The loading case** (row 35).

**The 401 case** is killed by row 9: without the boundary, the 401 reaches the screen as could-not-load, so the case
measures the boundary's takeover.

## 4 · Gates

Named **63 / 63**; whole **3334 / 3334**, 82 files; `tsc` 0; `oxlint` 0.
