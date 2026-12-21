<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T132 · Phase 1 — Specification Extraction

## Business Rules
- **R37**: scaling uses "string or bigint shifting and SHALL NOT use JS `Number`."

## Locked Decisions
- L7; `agents.md:70-72`: "string or bigint shifting".

## Acceptance Criteria (proposed)
1. **In `amount.ts`, no amount is ever of type `number`.** Checked with the TypeScript compiler, not by name: every
   expression of type `number` must be `decimals`, a `.length`, a literal, or built only from those. A unary `+` or an
   arithmetic operator on anything else fails, whatever the variable is called.
2. **The callers convert nothing on the way**: `Number`, `parseInt` and `parseFloat` are watched while the detail
   (underpaid and overpaid) and the receipt render, and while the create form is submitted. No call holds the amount's digits.
3. **The callers hold no amount as a number**: AC1's check over the four callers, with their own legitimate numbers named.
4. The record.

## Boundaries with its neighbours
- **T99, T130** own the list's watch. **T131** owns the values shown. **T133** owns zero decimals. None is repeated.

## Open Questions
- **OQ-T132-1 (owner): tests only?** (a) Yes: the path has no `Number` today. (b) Also give amounts a type of their own, so
  the compiler refuses a conversion. That touches every reader, and no requirement asks for it. **(a) is proposed.**
