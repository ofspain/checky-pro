<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T126 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. On the minors:
- **Minor 1 is right.** It is Kimi's own fix (09).
- **Minor 2 is wrong for the fifteenth time.** The record case was mutated **by hand** and failed (07 §1).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R59**: authenticate with an `Authorization` header | every open carries a bearer header (row 13; T123 rows 10-11) | **met** |
| R59: never a token in a URL | the bare relative path on every open, including after a renewal (row 13); `fetch` in one file, with no `EventSource`/`WebSocket` (T123 AC6) | **met** |
| R59: reopen after a successful renewal | at once, with the new token (rows 3, 4); what was missed is caught up (row 9) | **met against the seam**. Production renewal always rejects (`accessToken.ts`), so in production a stream 401 is clean re-auth (row 2; T124 AC5) |
| **R21 / L18 (in-tab)**: one renewal per tab | a stream 401 and a list 401 make one renewal (row 2) | **met** |
| **R22**: no half session | the "Live updates have stopped." path behind a dead token is gone; a failed renewal is the boundary's clean re-auth | **met** |
| **L6** | unchanged: one `fetch` file, the lint override pinned | **met** |
| **`streamNeverPlacesTokenInUrlAndReopensAfterRenewal`** | the named suite passes 10/10, and the record is asserted | **met** |

## 3 · Verdict

**PASS.**

**For T127 (read, 2026-12-21):** `shareRenewalAcrossTabs` has **no production caller** (`crossTabRenewal.ts:121`), so
L18's cross-tab half is not wired. T127's scope is decided at its Phase 1.

**Carried:**
- **Owner:** OQ-T126-1, OQ-T126-2, OQ-T125-1, OQ-T125-2, OQ-T124-1, OQ-T124-2, OQ-T123-1, OQ-T123-2, OQ-T122-1,
  OQ-T122-2, OQ-T121-1, OQ-T119-1, OQ-T115-1, OQ-T115-2, OQ-T114-1, OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2,
  OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T124-1, FU-T121-1, FU-T119-1, FU-T115-1 and FU-T105-1.
