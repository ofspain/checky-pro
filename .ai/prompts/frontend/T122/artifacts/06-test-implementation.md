<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T122 · Phase 6 — Test Implementation

`features/invoices/addressPoisoningWarningOnReceipt.test.tsx` has **13 cases**. It is built on T115's harness (the
live receipt 72816a12, its payment 6d85fef6, `LABELS` and `expectReceiptUnchanged`), and every flagged body is built.

| AC | Cases | What |
|---|---|---|
| AC1 (D1, D2) | 2 | flagged ATTESTED and HELD: the region is exactly [status line, warning] |
| AC2 | 1 | the live, unflagged receipt: its status alone |
| AC3 | 1 | the warning is inside the live region, not outside it |
| AC4 (D3) | 3 | a 500, the own payment missing from the list, and a non-boolean flag: the failure line alone |
| AC5 | 2 | the signed rows are exactly T114's, verbatim, and the warning is none of them; the requests stay two |
| AC6 | 2 | own unflagged with another flagged: no warning; own flagged with another unflagged: the warning |
| AC7 | 1 | the warning is the T121 value; the region names the payment's `fromAddress` nowhere |
| AC8 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 13/13 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3802/3802** over 104 files (3789 + 13) |
