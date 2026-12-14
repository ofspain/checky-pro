<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T99 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the sixty-third copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T98's). T99 is test-only, so every row mutates T98's production path, or a module outside it (row
10), and asks whether T99's suite sees it.

| Pass | Rows | Result |
|---|---|---|
| 1 (`…-pass1.txt`) | 11 | baseline 0 / 3360; canary killed; rows 2-8, 10, 11 **killed own**; **1 DISAGREEMENT: row 9**, the predicted survivor, killed **inherited** |
| 2 (`…-pass2-row9.txt`) | 9 | after the fix below: **survived**, as predicted |
| 2 (`…-pass2-row12.txt`) | 12 | **killed own** |

**Totals:** 12 rows: 1 canary, 10 killable (**10 / 10 killed own**), 1 predicted survivor (row 9, legal).

## 2 · What the disagreement found: T98's suite contradicted a LOCKED rule

**Row 9** strips leading zeros through `BigInt`, which `agents.md:70-72` allows ("string or bigint shifting") and
which is exact. T99's suite let it through, as designed. **T98's scaler scan killed it**, because that scan banned
`BigInt`: the same contradiction Kimi caught in T99's own brief (03 §2.1). The ban is removed from T98's two scans,
and its case is renamed "…(L7; BigInt allowed)" (`6cbad6ea`, committed before the re-run). Row 9 now survives. **This
is an edit to T98's closed suite, recorded here and in 09.**

## 3 · Per-case audit (canary excluded)

**20 / 26** cases are killed by a non-canary row. Pass 2's row 12 (multiplying by `10 ** -decimals`, measured to give
`0.09999999999999999` for `100000`/6) kills the `0.1` and `0.2` case.

**The six cases not killed, each for a measured reason:**
- **`300000`/6 → `0.3`:** every float form gives `0.3` exactly (measured: `/ 10 ** 6`, `* 10 ** -6`, `* Math.pow(10, -6)`,
  `* 0.000001`). The case documents a value; no float mutant can fail it.
- **Unquoted `1e21` and the 30-digit number:** an accepting mutant (row 7) stringifies them to `1e+21` and
  `1.2345678901234568e+29` (measured), which the reader's digit pattern still refuses. They guard a mutant shape no
  production line takes today.
- **The two SENTINELS:** instrument checks; their subject is the test's own spies and scan.
- **The `tasks.md` record.**

**Cases killed by one row only:** the reach case (row 10), and the unquoted `1500000` and `9007199254740993` cases
(row 7).

**Row 8**, a `Number(amount)` check that changes no output, is killed by the three spy cases and the scan, and by
nothing that reads the screen. That is AC2's reason to exist.

## 4 · Gates

Named **26 / 26**; whole **3360 / 3360**, 83 files; `tsc` 0; `oxlint` 0.
