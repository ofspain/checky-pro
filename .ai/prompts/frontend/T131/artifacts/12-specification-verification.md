<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T131 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Two statements are wrong:
- **"15 rows: 1 canary, 14 regular".** There are **16**: the canary and 15 regular, as its own "15/15" implies.
- **AC1, 19 cases.** That counts AC2's six receipt cases twice; AC1 has 13 (09).

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R37**: "scale the token base unit by its token decimals" wherever a value is displayed | every display at six decimals (rows 2-6); a display that shifts for itself is caught (row 14) | **met** |
| **R37**, the receipt's signed base units | shown as signed beside the scaled amount (row 7) | **met** |
| **L7**, the scaler's edges | rows 8-13, 15, 16 | **met** |
| **`baseUnitAmountsScaledByTokenDecimalsWithoutNumber`** | 36/36, and the record is asserted | **met** |

**Not checked live:** Docker is down.

## 3 · Verdict

**PASS.** **Carried:** OQ-T131-1 (frozen a); AC4's text match misses an amount passed as a prop (none is today).
