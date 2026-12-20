<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T112 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): freeze after 2.1, 2.4, 2.5 |
| **Owner items** | none |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | the matrix: six states × {without, with a violating `receiptUuid`} = 12 | **Accepted, corrected to 11.** A HELD body *with* a `receiptUuid` is not before attestation. By T111's rule it is held *after* attestation, which is T115's case, and its receipt is shown. The matrix is CREATED, WATCHING, SEEN, CONFIRMING and FINALIZED × {without, with}, plus HELD without (D1) |
| 2.2 | count on the pathname prefix | **Accepted** (D2) |
| 2.3 | no receipt link in the container | **Accepted** (D2) |
| 2.4 | `receiptUuid` absent from text and every attribute | **Accepted** (D2) |
| 2.5 | the refresh via T110's interval | **Accepted** (D2) |
| 2.6 | REACHED: the status words first | **Accepted** (D2) |
| 2.7 | a failure means remove the production change | **Accepted** |
| 2.8 | cite the FINALIZED and HELD words from the catalogue | **Accepted** |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | `features/invoices/receiptNotShownBeforeAttested.test.tsx`. **Live bodies:** SEEN, FINALIZED (T105), WATCHING (T106), HELD (T108). **Built and labelled:** CREATED and CONFIRMING. The "with" variants add a `receiptUuid` and are labelled as contract-violating |
| D2 | **Per case, at arrival and again after one `REFRESH_INTERVAL_MS` tick:** <ul><li>REACHED: the status is `statusKey`'s words;</li><li>no request path starts `/api/v1/receipts/`;</li><li>no `a[href*="receipts/"]`;</li><li>the `receiptUuid`, if any, is in no text and no attribute of the document</li></ul> Plus the record. 12 cases in all |
| D3 | No production change |
