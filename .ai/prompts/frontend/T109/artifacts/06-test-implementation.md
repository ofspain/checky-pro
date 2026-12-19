<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T109 · Phase 6 — Test Implementation

`features/invoices/heldNeverLabelledPending.test.tsx`: **4 cases**. It uses T108's live HELD invoice and HELD
payment, duplicated with their capture cited (D1).

| AC | Cases | What |
|---|---|---|
| AC1 | 2 | the whole screen: "On hold" exactly twice (REACHED), then no /pending/i in the text; and no attribute of any element matches it (REACHED: the payments list's `aria-label` is present) |
| AC2 | 1 | the keys of `invoice.*`, `invoices.*` and `paymentState.*` whose value says "pending" are exactly `['paymentState.finalizedStatus']` |
| AC3 | 1 | the record |

**Verified:**
- named 4/4;
- `tsc` 0 and `oxlint` 0;
- whole suite **3643/3643** (3639 + 4).
