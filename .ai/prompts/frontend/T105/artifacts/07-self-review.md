<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T105 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`, the 69th copy of the machinery (byte-identical to T104's). Its baseline is
3610/3610.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 21 | canary row 1 killed (12 cases). **19 own killed.** **Row 8 was BROKEN**: it changed the opening `<ol>` to `<ul>` and left `</ol>`, so StepList.tsx did not parse and 3047 tests never ran. No survivors |
| repairs and pass 2, each measured alone with the T105 suite | 8 (both tags), 22, 23, plus the `tasks.md` record | **all killed**: row 8 by 8 order cases and the design suite's ref case; row 22 (`seen: 'Observed'`) by the step-names and frozen-copy cases; row 23 (a second payments GET) by "read once"; the record by editing `Verifies` in `tasks.md` (restored with `git checkout`) |

**Totals:** 23 rows, 22/22 own killed, no survivors, no equivalents.

## 2 · Per-case audit (canary excluded)

- **Pass 1: 19/22.** Unreached: the step names word for word, "read once", and the `tasks.md` record.
- **After pass 2: 22/22.**

## 3 · Self-review

- **Truthful marking (D2):** only `k === current` is marked. Row 4 (option c, everything up to the current step)
  and row 5 (the next step) are killed. The ATTESTED case asserts the other five items carry no attribute at all.
- **Separate guard (D1):** rows 14 (invoice states accepted) and 15 (case-insensitive) are killed.
- **The reader fails the whole read (D1):** rows 12 and 13 are killed, and the invoice stays shown.
- **HELD:** shows no path (row 9) and is never "pending" (row 11).
- **D6, nothing else changes:** T100-T103 stay green. Their `fieldLists` now scope to `main > dl` (05 §3).
