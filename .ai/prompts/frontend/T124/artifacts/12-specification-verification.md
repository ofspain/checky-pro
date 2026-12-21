<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T124 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. The split is now right (AC1 10). On the minors:
- **Minor 1 is half wrong.** `setImmediate` is **not** what other suites use: they settle on `setTimeout(0)`. This suite
  settles on `setImmediate` *because* it fakes `setTimeout`, and so cannot settle on it (04 §1, 2.11).
- **Minor 2 is right.**
- **Minor 3 is wrong for the thirteenth time.** The record case was mutated **by hand** and failed (07 §1).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R35**, first half of the drop clause: "IF the connection drops, THEN the SPA SHALL show a reconnecting state" | the measured drop shows "Reconnecting…" in the status region, and the list stays (rows 16, 23); the stream is reopened on the frozen schedule, one at a time (rows 1, 9-11, 17, 20) | **met** |
| R35, "…and SHALL resume" | a reopened 200 clears the line, and the next arrival lands (rows 4, 13, 22) | **met** |
| R35, "…without duplicates" | **T125's**. Today's merge already skips an arrival whose id is listed (T123 row 3). Re-reading the unread list on reconnect is T125's to decide | **T125** |
| **R59** | each reopen sends the token anew in the header (row 21) | **met** |
| **agents.md:64**: renewal is the boundary's | a 401 stops, with no renewal (rows 2, 14) | **met** (T127 owns renewal) |
| **`streamDropShowsReconnectingState`** | the named suite passes 25/25, and the record is asserted | **met** |

## 3 · Verdict

**PASS.**

**Carried:**
- **Owner:** OQ-T124-1, OQ-T124-2, OQ-T123-1, OQ-T123-2, OQ-T122-1, OQ-T122-2, OQ-T121-1, OQ-T119-1, OQ-T115-1,
  OQ-T115-2, OQ-T114-1, OQ-T114-2, OQ-T111-1, OQ-T110-1, OQ-T110-2, OQ-T106-1, OQ-T105-1, OQ-T104-1, OQ-T104-2 and
  OQ-T98-7.
- **Backend:** FU-T124-1, FU-T121-1, FU-T119-1, FU-T115-1 and FU-T105-1.
