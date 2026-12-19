<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T107 · Phase 6 — Test Implementation

`features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx`: **5 cases**. It uses the live body, duplicated and
labelled (D1), and imports nothing from another suite.

| AC | Cases | What |
|---|---|---|
| AC1 | 1 | status Watching; only step 1 marked; the line present while `confirmedAt` is null as sent (asserted) |
| AC2 | 2 | every `<time>` in the entry is exactly `[reorgedAt]` (the body's `seenAt` asserted present); SEEN and every later step carry no attribute, after asserting all six rendered |
| AC3 | 1 | `seenAt` and `confirmedAt` both null: the line still shows with `reorgedAt` |
| AC4 | 1 | the record |

**Verified:** named 5/5, `tsc` 0, `oxlint` 0, whole suite **3628/3628** (3623 + 5).
