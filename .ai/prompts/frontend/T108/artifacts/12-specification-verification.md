<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T108 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

Approve: **agreed**. The split and the coverage table are right.

Two of its minor notes need correcting:

- **Minor 2 is wrong a fourth time running.** The record case runs in Vitest; only its mutation was done by hand,
  and that edit **failed** the case.
- **Minor 3 is right but understates the case.** CREATED and WATCHING were dropped deliberately: 04, Kimi's own 2.4.
  Their HELD bodies carry no evidence, which is T105's minimal HELD case. That case stands green and unedited.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| `tasks.md:206`: HELD the current state whatever preceded it; `heldFromAnyStateShown` | "On hold", with no step list, after FINALIZED (live) and after SEEN, CONFIRMING, ATTESTED and a reorg (built). T105 covers the minimal body. The named suite passes 11/11 and the record is asserted | **met** |
| **R32** truthful | no earlier field turns the entry into a forward state: rows 2, 3, 5 and 6 | **met** |
| **L8** | no receipt or link from a held `receiptUuid` (row 4); the move back is kept (row 7) | **met** |
| `agents.md:74` "from any state" vs the server's FINALIZED/ATTESTED only | the view reads only `state`, so it is correct under both (00 §3) | **met**, divergence recorded |

## 3 · Verdict

**PASS.**

**Carried:**
- **Owner:** OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2, OQ-T98-7.
- **Backend:** FU-T105-1.
- **Unmeasured:** ATTESTED → HELD live.
