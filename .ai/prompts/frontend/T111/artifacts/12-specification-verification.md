<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T111 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. AC1-AC4 are right.

**AC5 and AC6 are swapped, and minor 3 is wrong.**
- In the suite, AC5 is the live announcement (1 case) and AC6 is the copy and the record (2 cases).
- The frozen words and the record are **two** tests (`it('the frozen words (D1)')` and
  `it('records T111 in tasks.md')`), not one combined case.
- The total still comes to 12.

**Minor 2 is wrong a seventh time.** The record case runs in Vitest; only its mutation was done by hand, and that
mutation failed the case.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R56**: a HELD payment before attestation shows a neutral "on hold, no receipt issued" | the live blocked-sender hold (`receiptUuid` and `attestedAt` null) reads "On hold, no receipt issued" (rows 1, 11); an absent receipt reads the same (row 6) | **met** |
| **R56**: reveals no compliance reason | no reason word in the entry's text or attributes (row 4); the blocked sender's address appears nowhere (row 5); no reason field exists in the contract | **met** |
| **`tasks.md:209`**, `heldWithoutReceiptShowsNeutralCopyRevealingNoReason` | the named suite passes 12/12, and the record is asserted | **met** |
| **L8** / R32 | a hold with a receipt keeps "On hold" (rows 2, 10), so the receipt decides; no other state changes (row 3); the live announcement agrees (row 9) | **met** |

## 3 · Verdict

**PASS.**

**Owner items, carried:**
- OQ-T111-1 (a), open to override;
- OQ-T110-1;
- OQ-T110-2;
- OQ-T106-1;
- OQ-T105-1;
- OQ-T104-1;
- OQ-T104-2;
- OQ-T98-7.

**Backend item, carried:** FU-T105-1.
