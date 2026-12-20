<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T112 · Phase 6 — Test Implementation

`features/invoices/receiptNotShownBeforeAttested.test.tsx`: **12 cases**.

- **AC1-AC3, 11 cases**, `it.each` over D1's matrix:
  - CREATED, WATCHING, SEEN, CONFIRMING and FINALIZED, each without and with a contract-violating `receiptUuid`;
  - HELD before attestation.

  Each case runs at arrival and again after one T110 interval. It checks:
  - REACHED: the status words, which are T105's and T111's, cited;
  - no `/api/v1/receipts/` request;
  - no `a[href*="receipts/"]`;
  - the uuid appears nowhere in the document's text or attributes.

  It ends by checking that the refresh did happen: two invoice reads.
- **AC4, 1 case:** the record.

**Verified:**

| Check | Result |
|---|---|
| Named suite | 12/12 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3678/3678** over 96 files (3666 + 12) |
