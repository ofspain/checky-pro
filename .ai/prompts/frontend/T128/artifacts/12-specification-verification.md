<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T128 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Three statements are wrong:
- **"13 rows: 1 canary, 12 regular".** There are **14**: the canary and 13 regular, as its own "13/13" implies.
- **"21 sub-cases in one test".** Seven tests, each with three positions.
- **"The record case is … not mutation-tested".** `07-named-suite-audit.txt` shows the edited record failing it.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R36**, history half: "show only that merchant's data" | the owner check, 13/13 rows; the request is T98 AC1's | **met** |
| **R36**, export half and amounts | T129, T130 | not this task |
| **R20 / T30 F4**: no identity off a token | one exception, the owner's, held by T30's guard and its control | **met, as amended** |
| **`merchantSeesOnlyOwnHistory`** | 18/18, and the record is asserted | **met** |

**Not checked live:** Docker is down.

## 3 · Verdict

**PASS.** **Carried:** OQ-T128-1 (frozen a) and the `sub` exception; T127's carried list, unchanged.
