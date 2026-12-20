<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T111 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No reason word" passes over an empty entry | the scan first finds the neutral words. Row 4 kills it |
| "Sender nowhere" passes because the body has no sender | `fromAddress` is asserted present (a 40-hex address). Row 5 kills it |
| "Neutral for the live body" passes because the body has a receipt | `attestedAt` and `receiptUuid` are asserted null. Row 11 kills it |
| "With a receipt, On hold" passes because no receipt reached the entry | row 10 (the entry never told) kills it |
| The announcement case passes on arrival lines | it asserts no line on arrival first. Row 9 kills it |
| A reason word written outside the catalogue | the scan reads rendered text and attributes, not the catalogue. Row 5 shows a component-side leak is caught |

## 2 · Totals

| | |
|---|---|
| Split | **AC1 2, AC2 2, AC3 2, AC4 3, AC5 1, AC6 2 = 12**. No suite change |
| Rows | 11, of which **10/10 own** were killed |
| Per-case | **12/12** |
| Whole suite | **3666/3666** |
