<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T112 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict is **approve**, and I agree.
- The split is right.
- Minor 3 is right.
- **Minor 2 is wrong for the eighth time.** The record case runs in Vitest. Only its mutation was done by hand, and
  that mutation failed the case.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R33**: no receipt before ATTESTED | Checked for CREATED, WATCHING, SEEN, CONFIRMING, FINALIZED and a pre-attestation hold, at arrival and across a refresh: no receipt request, no link, no uuid (rows 2-8). This holds even for a contract-violating `receiptUuid`, so the rule is the state's | **met** |
| R33: FINALIZED shows "finalized, receipt pending" | T105's status words (cited; T113 pins them) | **met elsewhere** |
| **`tasks.md:212`**, `receiptNotShownBeforeAttested` | the named suite passes 12/12, and the record is asserted | **met** |
| **L8** | the receipt's presence is tested against the state, not the field | **met** |

## 3 · Verdict

**PASS.**

This suite is now the guard **T114's receipt view must pass**.

**Carried:**
- **Owner:** OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T105-1.
