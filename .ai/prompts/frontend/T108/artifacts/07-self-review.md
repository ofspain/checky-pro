<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T108 · Phase 7 — Self-review and mutation

## 1 · Run

The harness is `07-mutation-harness.py`, the 72nd copy of the machinery (byte-identical to T107's). Its baseline is
3639/3639. Rows 3-6 carry the whole payment item into the entry (three edits), as a regression that read the
earlier evidence would have to.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 7 | canary killed; **6/6 own killed**; no survivors, none broken, no disagreements |
| by hand | the `tasks.md` record | **killed**: an edit to `Verifies` failed the case; restored with `git checkout` |

## 2 · Per-case audit (canary excluded)

**10/11 from the harness, 11/11 with the record.** Each predecessor's evidence has its own row:

| Evidence | Row |
|---|---|
| `finalizedAt` | 3 |
| `receiptUuid` | 4 |
| `attestedAt` | 5 |
| short of finality (`seenAt`/`confirmedAt`) | 6 |
| `reorgedAt` | 7 |

## 3 · Self-review

- No production change (D3).
- The live body is cited, and each built body is labelled with why it is built (D1).
- T105's minimal HELD case is not restated (D2, Kimi 2.4).
