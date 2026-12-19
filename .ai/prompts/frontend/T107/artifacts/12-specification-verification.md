<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T107 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split, the counts and the vacuity table are right.

**Minor 2 is wrong a third time running:** the `tasks.md` record case runs in Vitest. What was done by hand is its
mutation, and that edit **failed** the case (07 §1), which is the point.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| `tasks.md:205`: the second backward move shown as it happened; `reorgSeenToWatchingShownTruthfully` | the live SEEN → WATCHING body shows status Watching, WATCHING the only marked step, and "Moved back by a chain reorganisation" at `reorgedAt` (AC1; T106 renders it). The named suite exists, 5/5, and the record is asserted | **met** |
| **R32** `SEEN → WATCHING` shown truthfully | the kept `seenAt` is never shown (row 2) and never marks SEEN (row 3); no later step is marked (row 5) | **met** |
| **L8** as they occur | the line rests on `reorgedAt` alone, not on `seenAt` or `confirmedAt` (row 4) | **met** |
| Live evidence | captured on anvil by `evm_revert` (T106 00 §2), and duplicated with its capture cited | **met** |

## 3 · Verdict

**PASS.**

Carried:
- **Owner:** OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T105-1.
- **Unmeasured, out of scope:** re-payment after a reorg (00 §2).
