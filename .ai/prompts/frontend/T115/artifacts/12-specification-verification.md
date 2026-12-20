<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T115 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed.
- The split is now right: AC2 is 8 (correcting its Phase 8 count of 6), and there is no AC6.
- Minor 3 is right.
- **Minor 2 is wrong for the tenth time.** The record case runs in Vitest. Only its mutation was done by hand, and that
  mutation failed the case.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R34**: a payment placed in HELD after attestation has the hold shown alongside its receipt | the receipt view announces "Payment status: On hold" beside the fifteen unchanged signed fields (rows 1, 8). The status is the receipt's own payment's (row 6), and the held entry links its receipt (rows 2, 3) | **met**, against the contract's shape; **the backend never enters this state (FU-T115-1)** |
| **R32** / **L8**: shown truthfully | a status the server cannot give reads unknown, never "Attested" (rows 4, 5, 9 and 12). An attested payment reads "Attested" (row 13) | **met** |
| **Payment-service L11**: the attested record is never rewritten | the receipt view shows the signed record as signed; the hold is a separate line | **met** |
| **R56**: no reason named | rows 8 and 10; the reason-word scan | **met** |
| **R33** (T112) | unchanged; no hold without a receipt links anything (row 3) | **held** |
| **`tasks.md:216`**, `receiptShowsHoldAfterAttestedReorg` | the named suite passes 17/17, and the record is asserted | **met** |

## 3 · Verdict

**PASS.**

**Carried:**
- **Owner:** OQ-T115-1 (a), OQ-T115-2 (a), OQ-T114-1, OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1,
  OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** **FU-T115-1** (ATTESTED→HELD never performed, though payment L11 says MUST) and FU-T105-1.
