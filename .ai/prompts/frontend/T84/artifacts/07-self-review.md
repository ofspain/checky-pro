<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T84 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T84 — adminActivateAccount (R27) |
| **Harness** | 48th copy, machinery byte-identical to T83's; every anchor asserted unique before writing |
| **Runs** | `pass1` (rows 1-20); rows 21-25 alone (pass 2, from the per-case audit) |

## 1 · Result

| | |
|---|---|
| Regressions | **23 / 23 killed, all own** (rows 2-12, 14-25) |
| Predicted survivor | **TR-T84-13**: the step's render no longer re-checks that its action is still offered. Equivalent: every path that changes the shown status also closes the step (confirm closes it before sending; a lookup clears it) |
| Canary | TR-T84-1 (Activate never offered): 16 failures |
| Per-case | **21 / 22** instances by a non-canary row (counting `it.each`). The one left is the `tasks.md` record. The catalogue case is killed only by row 6, broadly |

## 2 · What the runs found

| Row | Finding |
|---|---|
| **TR-T84-10** | Kimi's Phase 3 `submit()` reset of the in-flight guard, restored as a mutant: **killed**, by the interleaving case alone ("A in flight, look up B…"). The frozen §0 reasoning holds under test |
| Pass 2 (21-25) | Five cases were killed only by row 6 (which removes confirmation and so breaks nearly every case): COMPLIANCE, 404, 403, 500, the superseded 200. Each now has a row aimed at it, and each was killed **by that case**. No suite change was needed: the cases were sound, the instrument was coarse |
| Shared code | Rows 4, 22-25 also fail T83's suite: the machinery is shared, and both suites pin it |

## 3 · Gates

Named **22 / 22**; whole **2877 / 2877**, 68 files; `tsc` 0; `oxlint` 0. T83's suite unchanged since T83 closed.
