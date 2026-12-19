<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T110 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

Kimi recommends approving. **Agreed.** The split and the coverage table are right.

- **Minor 2 is wrong a sixth time.** The record case runs in Vitest. Only its mutation was done by hand, and that
  mutation failed the case.
- **Minor 3 is right.**

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| `tasks.md:208`: a state change appears without a page reload; `paymentStateUpdatesWithoutReload` | forward, reorg and hold changes appear on successive reads in the same rendered screen (AC1; rows 1, 5, 15). The named suite passes 11/11, and the record is asserted | **met** |
| **R32**: the current state truthfully | a stale answer never overwrites a newer one (row 2); the invoice state follows (row 5); a failed refresh shows no false failure and keeps the last true view (rows 3-4) | **met** |
| **L6** | the same generated-client GETs; no new exception; the stream is untouched | **met** |
| **L4**, timing (`identityErrors…` AC6) | the one new timer is on no auth path and is accounted for, with its reason, in the allowlist | **met** |
| A11y: status message (WCAG 4.1.3) | a changed status is announced politely, once, never on arrival (rows 10-13); focus never moves (row 14) | **met** |
| Cost | two GETs per 5 s per open, visible detail screen; none while hidden or after leaving (rows 6-9) | recorded |

## 3 · Verdict

**PASS.**

**Owner items carried:**
- OQ-T110-1, (a), open to override.
- OQ-T110-2, (a), open to override.
- OQ-T106-1.
- OQ-T105-1.
- OQ-T104-1.
- OQ-T104-2.
- OQ-T98-7.

**Backend carried:** FU-T105-1.
