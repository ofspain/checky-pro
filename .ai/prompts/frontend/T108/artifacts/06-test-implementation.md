<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T108 · Phase 6 — Test Implementation

`features/invoices/heldFromAnyStateShown.test.tsx`: **11 cases**. One body is live (FINALIZED → HELD, its capture
cited); four are built and labelled (SEEN, CONFIRMING, ATTESTED with `receiptUuid`, reorged).

| AC | Cases | What |
|---|---|---|
| AC1-AC2 | 5 | per body: status "On hold"; labels exactly `[Status]` (`[Status, Moved back]` for the reorged one); no `<ol>` |
| AC3 | 5 | per body: REACHED ("On hold" present), then no step name, no "Finalized, receipt pending", no `<a>` |
| AC4 | 1 | the record |

**Verified:** named 11/11, `tsc` 0, `oxlint` 0, whole suite **3639/3639** (3628 + 11).
