<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T130 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. One statement is wrong: **"13 rows: 1 canary, 12 regular"**. There are **14**: the canary
and 13 regular, as its own "13/13" implies.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R36**: "present every amount as a decimal string", the list | every row, state and place (rows 2-13) | **met** |
| **R36**, the export | the file's amounts are the server's digits (row 14) | **met**, in base units, as OQ-T129-1 (a) froze |
| **L7** | no numeric conversion over a whole list (rows 4, 5) | **met** |
| **`historyAmountsAreDecimalStrings`** | 17/17, and the record is asserted | **met** |

**Not checked live:** Docker is down.

## 3 · Verdict

**PASS.** **Carried:** OQ-T130-1 (frozen a); T129's list, unchanged.
