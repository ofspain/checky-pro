<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T131 · Phase 1 — Specification Extraction

## Business Rules
- **R37**: "WHERE a monetary value is displayed, THEN the SPA SHALL scale the token base unit by its token decimals using
  string or bigint shifting and SHALL NOT use JS `Number`."

## Locked Decisions
- L7; `agents.md`: "Every display scales the base unit by its token's decimals."

## Acceptance Criteria (proposed)
1. **Each display scales by its own token's decimals**: the list, the detail's Amount, Paid and difference, and the
   receipt's Amount, each at 0, 2, 8, 18 and 255 decimals as well as 6. Expected values are written out.
2. **The receipt's base units stay the signed digits**, beside the scaled amount, at any decimals.
3. **The scaler itself**, called directly: shifting is exact at the edges (fewer digits than decimals, as many, one more;
   leading zeros; all zeros; `2^256 - 1`), and `toBaseUnits` gives back what `scaleBaseUnits` showed.
4. **Every display goes through the one scaler**: a scan of production code finds each amount rendered through
   `scaleBaseUnits`, but for the receipt's labelled base units.
5. The record.

## Boundaries with its neighbours
- **T132** owns "no `Number` in the scaling path". T131's AC1 uses amounts past 2^53, and repeats no scan of conversions.
- **T133** owns the zero-decimal token's wording: a whole amount, with no point. T131 only includes 0 among its values.

## Open Questions
- **OQ-T131-1 (owner): tests only?** (a) Yes: every display already scales correctly. (b) Also change a display. No
  requirement asks for it. **(a) is proposed.**
