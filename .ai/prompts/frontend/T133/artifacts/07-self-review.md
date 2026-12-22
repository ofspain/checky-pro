<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T133 · Phase 7 — Self Review

## 1 · Results

| Check | Result |
|---|---|
| Harness, whole suite per row (`07-mutation-harness.txt`) | **12/12 regular rows killed**, all own; canary killed; no survivors, broken rows or disagreements |
| Per-case, rows 1-8 and the record | 14 of 22 failed. Not failed: the four taken amounts, `2.50` at 1 (both), `.5`, and the `2.5` control |
| Rows 9-13, added for those | each fails its target on the named suite |
| **Per-case, final** | **22/22** |

## 2 · What the suite adds

**Row 2**, 00 §3's hole (zeros typed past the decimals are taken: `5.0` at 0 becomes `50`), is killed **only by this suite**.
The other eleven are caught by T104's, T131's or T132's suites too; here they pin the same behaviour at 0 decimals.

## 3 · For the reviewer

- Row 9 drops typed trailing zeros before the place count. It refuses nothing that is wrong and takes `5.0` at 0 as `5`, which
  OQ-T133-1 (a) forbids. It is option (b), not a defect, and fails here only because (a) was frozen.
- **Not checked:** the live endpoint.
