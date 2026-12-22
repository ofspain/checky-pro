<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T132 · Phase 6 — Implementation Notes

**Tests only** (OQ-T132-1 a). No production file and no existing suite changed.

- **New:** `features/invoices/amountScalingUsesNoNumberType.test.tsx`, **17 cases**: AC1 7 (a sentinel, the importer check,
  one per file), AC2 9 (a sentinel, the detail 4, the receipt 2, the create form 2), AC3 1.
- AC1 parses with Vite's `parseSync` and lists each `- * / % **`, bitwise operation, comparison, loose equality, sign, `++`,
  compound assignment, and `Number`, `parseInt`, `parseFloat`, `Math` or `Intl`, per file, in source order. **25** are written
  down, each with what it works on.
- AC2 reuses T99's watch, over runs of **six** digits, at a 12-digit and a 20-digit amount per screen.

| Check | Result |
|---|---|
| Whole suite (two shards) | **4019/4019**, 114 files: 4002 + 17 |
| `tsc` / `oxlint` | 0 / 0 |
| Live | **not run**: Docker is down |
