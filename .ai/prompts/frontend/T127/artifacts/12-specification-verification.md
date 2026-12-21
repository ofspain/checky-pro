<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T127 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Two statements are wrong:
- **"5 rows: 1 canary, 4 regular".** The harness has **6**: the canary and 5 regular, as Kimi's own totals (5/5) imply.
- **"The record case is … not mutation-tested"**, for the sixteenth time. `07-named-suite-audit.txt` shows the edited
  record failing it.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R59**: reopen after a successful renewal | at once with the new token (T126 rows 3, 4), including a renewal another call started (rows 2, 3, 6) | **met against the seam**; production renewal always rejects |
| **L18, in-tab**: one renewal per tab | the stream's 401 joins the list's renewal (row 2) | **met** |
| **L18, cross-tab**: tabs share renewal | `shareRenewalAcrossTabs` has no production caller | **not met here**; FU-T127-1, task 33's |
| **`streamReopensAfterRenewal`** | the named suite passes 4/4, and the record is asserted | **met** |

## 3 · Verdict

**PASS**, for the scope OQ-T127-1 (a) froze. The notifications block, T123-T127, is complete.

**Carried:** OQ-T127-1 (frozen a); FU-T127-1; and T126's carried list, unchanged.
