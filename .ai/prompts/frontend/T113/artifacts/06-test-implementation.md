<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T113 · Phase 6 — Test Implementation

`features/invoices/finalizedShowsReceiptPendingCopy.test.tsx` has **4 cases**.

| AC | Cases | What |
|---|---|---|
| AC1 | 2 | R33's bullet and `agents.md`'s FINALIZED sentence are each isolated (exactly one), then each yields exactly one quoted phrase, whitespace collapsed. The two are equal and contain "receipt pending". `finalizedStatus` equals the phrase in sentence case |
| AC2 | 1 | the live T105 FINALIZED body: exactly one Status `dt`, whose value equals the spec's phrase in sentence case |
| AC3 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 4/4 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3682/3682** (3678 + 4) |
