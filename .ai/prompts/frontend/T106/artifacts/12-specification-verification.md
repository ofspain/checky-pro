<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T106 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. **The AC split (4/3/4/2) is right**, as are the counts and the rows.

Three notes are wrong or stale:
- **Minor 1:** "Phase 10 only hardened vacuity resistance". **Phase 10 changed nothing**: it audited.
- **Minor 2:** it repeats the "by vs after" deviation. **The frozen copy is "by"** (04 D3). "After" was the unfrozen
  Phase 2 proposal (09).
- **Minor 3:** "measured by hand, and passed". **The record case runs in Vitest.** What was done by hand is its
  mutation (`tasks.md` is outside `REVERT_PATHS`), and that edit **failed** the case, which is the point.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| `tasks.md:203`: the backward move shown as it happened; `stateMachineShowsReorgReversalsTruthfully` | a reorged payment shows "Moved back by a chain reorganisation" with `reorgedAt` as a `<time>` (AC1; rows 1, 9). The named suite exists, 13/13, and the record is asserted | **met** |
| **R32**: reorg reversals (CONFIRMING → SEEN) shown truthfully | the CONFIRMING → SEEN body shows status Seen, Seen as the current step, and the move back (row 12). **That body is built from `markSeenIfConfirming`, not captured**: the transition cannot be produced live (FU-T105-1). SEEN → WATCHING is live | **met, with the live gap recorded** |
| **L8**: shown as they occur, and no claim the payment does not carry | no earlier state is named (OQ-T106-1 a; row 2). `reorgedAt` null or absent shows nothing (rows 5, 8, 14). The line is history, kept in any later state (rows 3, 4) | **met** |
| Contract | `reorgedAt` is not in `required` (`payments.yaml:359-360`), so absent reads as null; any non-string fails the read (rows 6, 7) | **met** |
| L6, L11, L14 | the existing single read; catalogue copy pinned (rows 10, 11); no route | **met** |
| T105 | unedited, 22/22 | **met** |

## 3 · Verdict

**PASS.**

**Owner items carried:**
- OQ-T106-1 (a), open to override.
- OQ-T105-1 (a), open to override.
- OQ-T104-1.
- OQ-T104-2.
- OQ-T98-7.

**Backend: FU-T105-1.** `chain.tx.confirmed` arrives about 20 ms before the payment row exists. It is dropped as
"no known payment" and never retried, so CONFIRMING, and with it the CONFIRMING → SEEN reversal, is never reached live.
