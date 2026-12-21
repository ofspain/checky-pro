<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T130 · Phase 6 — Implementation Notes

**Tests only** (OQ-T130-1 a). No production file and no existing suite changed.

- **New:** `features/invoices/historyAmountsAreDecimalStrings.test.tsx`, **17 cases**: AC1 1, AC2 2, AC3 12, AC4 1, AC5 1.
- AC1 and AC2 use one list of seven rows: one digit string under five tokens, an amount past 2^53, and `2^256 - 1`, across all
  six states. The shown forms are written out.
- AC3 puts eleven bad amounts first, in the middle and last. A control lists the same three rows when all are good.
- AC4 saves a CSV holding `2^256 - 1` (78 digits) and compares the whole text.

| Check | Result |
|---|---|
| Whole suite (two shards) | **3966/3966**, 112 files: 3949 + 17 |
| `tsc` / `oxlint` | 0 / 0 |
| Live | **not run**: Docker is down |
