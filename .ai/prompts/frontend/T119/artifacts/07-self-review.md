<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T119 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 81st copy of the machinery (byte-identical to T116's). Its baseline is
3759/3759.

**Row 14's anchor was first committed wrong** (d07a2685): a comment sits between the status line and the count block.
The commit chain did not stop on the failed anchor check. **It was repaired from the file's own text and committed
before any run.** The preflight would also have refused to run it.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 14 | canary killed; **13/13 killed** (12 own; row 14, the count before the status, **inherited** as declared: T105's and T106's exact label pins catch it); no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record | **killed**: restored with `git checkout` |

## 2 · Per-case audit (canary excluded)

**16/17 from the harness, and 17/17 with the record.**

| Cases | Killed by |
|---|---|
| Each reader case | row 9, plus its own row (10: negative; 11: not whole) |
| Each counting state | its own COUNTING row (3-5), plus row 8 (off by one) |
| The large count | row 7 (localised) |
| Each post-finality case | row 2 (every state); FINALIZED also by row 6 |
| The refresh | row 12 (a count change announced) |
| The unknown-token scan | row 13 |

## 3 · Self-review

- The count shows only before finality (OQ-T119-1 a), so the server's reset 0 (FU-T119-1) never reaches a merchant.
- Every older label pin stays exact, and two now check the value (05).
- The count is the integer's own digits, never localised (row 7).
- The T110 announcement still diffs `state` only (row 12).
