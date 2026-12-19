<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T107 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 71st copy of the machinery (byte-identical to T106's). Its baseline is
3628/3628. Rows 2-4 carry `seenAt` into the entry (three edits), as any regression of this kind would have to.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 5 | canary killed; **4/4 own killed**; no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record | **killed**: an edit to `Verifies` failed the case; restored with `git checkout` |

## 2 · Per-case audit (canary excluded)

**4/5 from the harness, 5/5 with the record.** Each WATCHING-specific claim has its own row:

| Case | Killing rows |
|---|---|
| seenAt never rendered | 2 |
| SEEN and later steps unmarked | 3 and 5 |
| the line rests on `reorgedAt` alone | 4 |

## 3 · Self-review

- No production change (D3). Every case passed against T106's implementation.
- T106's `SEEN -> WATCHING (live)` case is not restated. T107 asserts only the kept-`seenAt` and
  `confirmedAt`-independence claims, plus the standing position they rest on.
- The fixture is the live body, duplicated with its capture cited (D1).
