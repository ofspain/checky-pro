<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T89 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`: 41 rows (1 canary, 39 killable, 1 predicted survivor). Machinery byte-identical to T88's
(12,488 chars). Every anchor asserted unique before writing; the five regex rows were re-read after writing (a
Python escape warning while building them was benign: each mutated pattern is exactly the one intended).

| Run | Result |
|---|---|
| Pass 1 (`07-mutation-run-pass1.txt`), rows 1-37 | **35 / 35 killable killed**, all own; canary live (32 failed); 37 (401) survived as predicted; 0 disagreements |
| Pass 2 (`row38`-`row41`), from the per-case audit | 38-40 killed own. **41 killed only by other suites (`inherited`), a disagreement**: T89's COMPLIANCE case could not see it |
| Pass 2b (`row41b`), after strengthening that case (`dca120ba`, committed before the run) | **41 killed own** |
| **Total** | **39 / 39 killable killed** |

## 2 · Per-case (canary excluded)

**34 / 35.** The one left is the `tasks.md` record.

**The COMPLIANCE case was vacuous for the mutant that mattered.** It asserted no role field and no Assign, but the field
only appears beside a looked-up account, so giving COMPLIANCE the whole lookup (row 41) left it green. It now also
asserts there is no Look up button, the only way to reach the field.

## 3 · Against the freeze

| D | Met | Rows |
|---|---|---|
| D1 offered on all but DELETED; COMPLIANCE none | yes | 1, 2, 38, 39, 41 |
| D2 snapshot at Assign; step names both; focus Cancel; Enter is Assign | yes | 3, 4, 28, 33, 40 |
| D3 the measured refusals, no wider | yes | 14-27, 36 |
| D4 204 is success; streamed; each status its line | yes | 7, 29-32, 34 |
| D5 copy, pinned by value | yes; 409 wording deviates (05 §3) | 35 |
| D6 re-read takes a new generation; row kept during the POST | yes | 8-10, 12 |
| D7 a lookup clears the field | yes | 13 |
| Beyond (05 §3): re-read on failed; account kept | yes | 9-11 |

## 4 · Gates

Named **35 / 35**; whole **3005 / 3005**, 73 files; `tsc` 0; `oxlint` 0.

## 5 · Open

OQ-T85-4 (401: row 37), OQ-T89-3 (backend should refuse roles on DELETED), FU-T89-1 (unknown account → 500),
FU-T89-2 (contract lists only 204), OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.
