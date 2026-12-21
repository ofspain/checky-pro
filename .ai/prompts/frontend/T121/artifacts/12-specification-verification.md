<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T121 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split and minors 1-3 are right. Minor 3 restates 07 §2 accurately.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R55** (payment view): a payment carrying the flag shows a warning | flagged FINALIZED, ATTESTED, HELD and SEEN warn, first in their own entry (rows 3-6, 10) | **met** |
| **R55**: … and only such a payment | unflagged states and a look-alike sender warn nowhere (rows 2, 3) | **met** |
| **L8**: the server's value alone | the flag is read strictly (rows 7-9), and no address is compared (D3) | **met** |
| **Crypto R17**: what the flag means | the copy is pinned verbatim (rows 11, 12) and claims only a resemblance | **met** |
| **`addressPoisoningFlagShowsWarningOnPaymentAndReceipt`** (payment half) | the named suite passes 19/19, and the record is asserted. The receipt half is T122 | **met** |

## 3 · Verdict

**PASS.**

**Carried:**
- **Owner:** OQ-T121-1, OQ-T119-1, OQ-T115-1, OQ-T115-2, OQ-T114-1, OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2,
  OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T121-1, FU-T119-1, FU-T115-1 and FU-T105-1.
