<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T130 · Phase 7 — Self Review

## 1 · Results

| Check | Result |
|---|---|
| Harness, whole suite per row (`07-mutation-harness.txt`) | **13/13 regular rows killed**, all own; canary killed; no survivors, broken rows or disagreements |
| Per-case (`07-named-suite-audit.txt`) | **15 of 17** cases fail on their own assertion under a regular row or the record edit. The other two are controls: the watch's sentinel, and the all-good list, which only the canary fails |

## 2 · What the suite adds

Phase 2 asked for mutants that only this suite kills. There are **five**:

| Row | |
|---|---|
| 3 | a held row shows no amount |
| 6, 7 | only the first, or only the last, row's amount is checked |
| 10 | spaces are trimmed |
| 13 | a missing or null amount reads as zero |

Rows 6 and 7 also fail `lintRejectsHandWrittenBackendFetch`, a check of the source, not of what is shown. The other eight
rows are caught by earlier suites too, so for those this suite is a second line.

## 3 · For the reviewer

- Under rows 6 and 7, some bad amounts crash the screen rather than list it, so those cases fail at the heading line. The
  others fail at the "failed" line.
- Kimi's 2.8 said AC1 kills "only the first or last row checked". It does not; AC3 does (04 §1).
- **Not checked:** the live endpoint.
