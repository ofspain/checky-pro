<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T130 · Phase 1 — Specification Extraction

## Business Rules
- **R36**: "… show only that merchant's data and present every amount as a decimal string."

## Locked Decisions
- L7 and `agents.md`: never a JS `Number`; every **display** scales by the token's decimals.
- OQ-T129-1 (a), frozen: the export file is the server's, so its amounts are base-unit strings.

## Acceptance Criteria (proposed)
1. **Every row.** A list mixing tokens of 0, 6, 8, 18 and 255 decimals, in every state, shows each amount scaled by its own
   row's decimals. Rows with the same digits and different decimals read differently.
2. **No row converts.** Rendering that whole list makes no numeric conversion holding any row's digits.
3. **One bad amount fails the list, wherever it is**: first, middle or last among good rows. For a number, a decimal, a
   sign, an exponent, a space, an empty or a missing amount. No row's amount is then on the screen.
4. **The export's amounts are not touched**: a CSV holding a 78-digit amount and one past 2^53 is saved with those digits.
5. The record.

## Open Questions
- **OQ-T130-1 (owner): is this task tests only?**
  - **(a)** Yes. The behaviour exists; the suite pins "every" and changes no production code.
  - **(b)** Also change what is shown, for example grouping (`1,234.5`) or a fixed number of places. No requirement asks
    for it, and T98 froze the present form.

  **(a) is proposed.**
