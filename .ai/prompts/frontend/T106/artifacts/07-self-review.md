<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T106 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`, the 70th copy of the machinery (byte-identical to T105's). Its baseline is
3623/3623.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 13 | canary killed; **12/12 own killed**; no survivors, none broken, no disagreements |
| 2, measured alone with the T106 suite | 14 (a null `reorgedAt` shows the line), plus the `tasks.md` record | **both killed**: row 14 by the null, absent and side-by-side cases; the record by editing `Verifies` in `tasks.md` (restored with `git checkout`) |

**Totals:** 14 rows, 13/13 own killed, no survivors, no equivalents.

## 2 · Per-case audit (canary excluded)

- **Pass 1: 11/13.** Unreached: "reorgedAt null" and the `tasks.md` record.
- **After pass 2: 13/13.**

## 3 · Self-review

- **D1, no earlier state named:** row 2 (the line says "Confirming") is killed by the "names no state" case, which
  first asserts the line is present.
- **D2, the reader:** absent is null (rows 5 and 8); a number, boolean or object fails the read (rows 6 and 7).
- **D3, any state:** the line shows while WATCHING, ATTESTED and HELD, not only SEEN (rows 3 and 4). Its time is
  `reorgedAt` as sent (row 9), under its own label (rows 10 and 11). The path still marks the current step (row 12),
  per payment (row 13).
- **The live gap:** the CONFIRMING → SEEN body is built from `markSeenIfConfirming` and labelled so in the suite;
  SEEN → WATCHING is live (FU-T105-1).
- **D5:** T105's suite is unedited and green.
