<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T133 · Phase 6 — Implementation Notes

**Tests only** (OQ-T133-1 a). No production file and no existing suite changed.

- **New:** `features/invoices/zeroDecimalTokenShowsWholeAmount.test.tsx`, **22 cases**: AC1 3 (list, detail, receipt), AC2 18
  (`toBaseUnits` 4 taken and 6 refused; the form 6 refused and 2 controls), AC3 1.
- Every amount shown is `1200`, `1000` or `200`, so a whole amount that loses its zeros fails.
- Refused: `5.`, `5.0`, `5.00`, `5.5` at 0, `2.50` at 1, and `.5` at 1. `.5` was first at 0, where the place count refuses it
  whatever the pattern says, so no row could fail that case alone.

| Check | Result |
|---|---|
| Whole suite (two shards) | **4041/4041**, 115 files: 4019 + 22 |
| `tsc` / `oxlint` | 0 / 0 |
| Live | **not run**: Docker is down |
