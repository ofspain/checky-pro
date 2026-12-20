<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T120 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split and minors 1-3 are right.

AC4's wording, "`confirmations` and `confirmedAt` only", is loose. It is the **confirmation-related** keys that are
exactly those two; `PaymentResponse` has 19 keys in all. The case is as frozen (D4).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R39**, restated (`tasks.md:182`): the count is shown without a "required" number | the field is the count alone, on Ethereum and Tron (rows 2-5); the entry has no threshold word or second number (rows 2-6) | **met** |
| … because finality is the chain's finalized marker (crypto R6, R7) | no threshold copy in the catalogue (rows 6-8); none in the contract, so the server offers none (rows 9, 10) | **met** |
| **`confirmationCountShownAgainstRequired`** | the named suite passes 11/11, and the record is asserted | **met** |

## 3 · Verdict

**PASS.** This closes R39 (T119, T120).

**Carried:**
- **Owner:** OQ-T119-1, OQ-T115-1, OQ-T115-2, OQ-T114-1, OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1,
  OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T119-1, FU-T115-1 and FU-T105-1.
