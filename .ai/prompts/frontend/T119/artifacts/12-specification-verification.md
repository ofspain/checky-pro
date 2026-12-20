<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T119 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split (5, 4, 5, 2, 1) and minors 1 and 3 are right.

**Minor 2 is right this time.** It calls the record case "a structural file read, measured by hand". The case runs in
Vitest; only its mutation was done by hand, and that mutation failed the case (07 §1).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R39**, restated (`tasks.md:181`): the current state is shown truthfully | the status is unchanged (T105-T111), and every case asserts it first | **met** |
| **R39** (restated): `confirmations` is shown truthfully | the server's count, as its own digits, before finality (rows 3-5, 7, 8); never the reset 0 after it (rows 2, 6; OQ-T119-1 a, FU-T119-1); a malformed count fails the read (rows 9-11) | **met** |
| **R39** (restated): no unknown-token outcome in the MVP | none in the catalogue or on screen (row 13) | **met** |
| **`unknownTokenAndConfirmationCountShownTruthfully`** | the named suite passes 17/17, and the record is asserted | **met** |

## 3 · Verdict

**PASS.**

**Carried:**
- **Owner:** OQ-T119-1, OQ-T115-1, OQ-T115-2, OQ-T114-1, OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1,
  OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T119-1, FU-T115-1 and FU-T105-1.
