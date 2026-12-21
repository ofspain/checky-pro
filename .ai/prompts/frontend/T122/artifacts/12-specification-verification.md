<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T122 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split and minors 1-3 are right. AC5's "16 fields" means 16 rows (Phase 9).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R55** (receipt view): a flagged payment's receipt shows a warning | flagged ATTESTED and HELD receipts announce it after the status line (rows 3-5, 8, 9, 13) | **met** |
| **`tasks.md:226`**: "the same warning" | the T121 catalogue value (row 9) | **met** |
| **`tasks.md:183`**: the flag comes from its payment | only the receipt's own payment's flag counts (row 7); the reader stays strict (row 10) | **met** |
| The signed receipt is unchanged | the rows are exactly T114's (row 11), and the reads stay two (row 12) | **met** |
| **`addressPoisoningWarningOnReceipt`** | the named suite passes 13/13, and the record is asserted | **met** |

## 3 · Verdict

**PASS.** This closes R55 (T121, T122) and the payment-verification block, T105-T122.

**Carried:**
- **Owner:** OQ-T122-1, OQ-T122-2, OQ-T121-1, OQ-T119-1, OQ-T115-1, OQ-T115-2, OQ-T114-1, OQ-T114-2, OQ-T111-1,
  OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T121-1, FU-T119-1, FU-T115-1 and FU-T105-1.
