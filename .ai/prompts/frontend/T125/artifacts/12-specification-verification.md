<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T125 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split is now right (AC5 5). On the minors:
- **Minor 1 is imprecise.** The measurement (09) was not about "the existing suite". A **dedicated probe** passed with
  the guard removed. **No** unmount-during-re-read case can fail, so the "focused case" Kimi suggests for later cannot
  be written either, unless React starts reporting late state sets.
- **Minor 2 is right.**
- **Minor 3 is wrong for the fourteenth time.** The record case was mutated **by hand** and failed (07 §1).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R35**: "…and SHALL resume without duplicates" | a resume re-reads unread (rows 1-3); each item is listed once by `notificationUuid` alone, in both orders, against the measured ns/µs pair (rows 6-8); missed items take their place (rows 4, 5, 9, 10) | **met** |
| R35 together with T124 | drop → "Reconnecting…" → reopen → catch up, with no duplicates | **met** |
| **L8**: the server's words and order | no client sort; server order is kept within missed items (row 5) | **met** |
| **`notificationsReconnectWithoutDuplicates`** | the named suite passes 18/18, and the record is asserted | **met** |

## 3 · Verdict

**PASS.** R35 is complete across T123-T125.

**Carried:**
- **Owner:** OQ-T125-1, OQ-T125-2, OQ-T124-1, OQ-T124-2, OQ-T123-1, OQ-T123-2, OQ-T122-1, OQ-T122-2, OQ-T121-1,
  OQ-T119-1, OQ-T115-1, OQ-T115-2, OQ-T114-1, OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1,
  OQ-T104-1, OQ-T104-2 and OQ-T98-7.
- **Backend:** FU-T124-1, FU-T121-1, FU-T119-1, FU-T115-1 and FU-T105-1.
