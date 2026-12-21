<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T124 · Phase 7 — Self-review and mutation

## 1 · Runs

`07-mutation-harness.py` is the 86th copy of the machinery, byte-identical to T123's from `def as_tuple` on. It mutates
the reader and the screen. The baseline is 3864/3864.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 1-23 | **21/22 killed**. Row 20 (a drop also reopens at once) "survived" with **0 failed, exit 1**: the run **hung** (below). The per-case audit: 22/25, with the rejected-fetch, leave-aborts and record cases unreached |
| 2, rows 1-10 (`07-harness-run-pass2-rows1-10.txt`) | 1-25 | stopped by the OS for **low memory** during row 11; the harness reverted the live mutant on SIGTERM, and the tree was clean. Rows 1-10 had matched pass 1 exactly |
| 2, resumed (`07-mutation-harness-pass2-resume.py`, `07-harness-run-pass2-rows11-25.txt`) | canary, 11-25 | **15/15 killed**, no disagreements |
| by hand | the `tasks.md` record | **killed**, restored with `git checkout` |

**Over pass 2, 24/24 regular rows are killed, all own.**

## 2 · What the audit caught

- **A test fixture that hid a mutant.** The suite's stream-answer queue **threw when empty**. Under row 20, each thrown
  open counted as a drop, which reopened at once, in an endless microtask loop. Vitest never finished the file, so the
  harness saw no failure. The queue now falls back to a stream that stays open, so every case counts its opens. Row 20
  is now killed by 12 cases.
- **Two unreached cases.**
  - Row 24 (a caught rejection read as an abort) kills the rejected-fetch case.
  - Row 25 (leaving does not abort the open stream) kills the leave case.
- Row 23 now fails 1 case, where pass 1 failed 7. The six it lost had died on the thrown queue. The one left is the
  case it targets: a failed read and a drop say both.

## 3 · Per-case audit (canary excluded)

**24/25 from the harness, and 25/25 with the record by hand.**

## 4 · Self-review

- **No two streams are ever open:** a reopen is scheduled only from an open's resolution (rows 1, 20).
- **Cleanup:** leaving clears the timer and aborts the stream (rows 15, 25).
- **The 401 stop:** it is terminal until T127 (rows 2, 14, 19).
- **The schedule:** pinned to the millisecond (rows 9-11, 17) and reset by a 200 (row 12).
- **The line clears only on a 200:** rows 13 and 22.
