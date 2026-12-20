<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T111 · Phase 6 — Test Implementation

`features/invoices/heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx` has **12 cases**. They use the live
T108 held body (blocked sender, no receipt), duplicated with its capture cited.

| AC | Cases | What |
|---|---|---|
| AC1 | 2 | the live body reads "On hold, no receipt issued" (its `attestedAt` and `receiptUuid` are asserted null); an absent `receiptUuid` reads the same |
| AC2 | 2 | the entry's text and every attribute contain none of block/sanction/screen/compliance/risk/flag/reason/pending, after first asserting the neutral words are there; the body's `fromAddress` (asserted present) appears nowhere in the document's text or attributes |
| AC3 | 2 | HELD with a receipt reads "On hold"; FINALIZED, ATTESTED (with a receipt) and SEEN keep their words |
| AC4 | 3 | a number, object or boolean `receiptUuid` fails the whole read |
| AC5 | 1 | polled from SEEN to the live held body, the announcement is "Payment status: On hold, no receipt issued"; nothing is announced on arrival |
| AC6 | 2 | the frozen words; the record |

**Verified:**

| Check | Result |
|---|---|
| named suite | 12/12 |
| `tsc` | 0 |
| `oxlint` | 0 |
| whole suite | **3666/3666** over 95 files (3654 + 12) |
