<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T113 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 77th copy of the machinery (byte-identical to T112's). Its baseline is
3682/3682.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 5 | canary killed; **4/4 own killed**; no survivors, none broken, no disagreements |
| by hand | `agents.md`'s phrase changed to "finalized, receipt awaited" | **killed**: the agreement case failed, and only it; restored with `git checkout` |
| by hand | the `tasks.md` record | **killed**: restored with `git checkout` |

The two spec-side mutants are outside `REVERT_PATHS` (`frontend/src`), so they were measured by hand. That is the same
method as every record case.

## 2 · Per-case audit (canary excluded)

**4/4 with the hand rows.**

| Case | Killed by |
|---|---|
| The agreement | the `agents.md` drift |
| The catalogue pin | rows 2 and 3 (drift; sentence case) |
| The render | rows 2-5. Row 4 renders the bare step name; row 5 adds a second Status field |
| The record | by hand |

## 3 · Self-review

- No production change (D3).
- `only()` fails on zero or several matches, so no assertion runs over an empty set. Before Phase 4 a whole-file
  pattern was measured to mis-pair quotes; the scoped pattern returns R33's phrase exactly.
- The suite cites the six cases that already pin these words (00 §1), and restates none of them.
