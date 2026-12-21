<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T132 · Phase 1 — Specification Extraction

## Business Rules
- **R37**: scaling uses "string or bigint shifting and SHALL NOT use JS `Number`."

## Locked Decisions
- L7; `agents.md:70-72`: "string or bigint shifting".

## Acceptance Criteria (proposed)
1. **Every numeric operation on the path is listed.** The five files are parsed (Vite's `parseSync`), and each arithmetic
   or bitwise operation, sign, `++`, compound assignment, and use of `Number`, `parseInt`, `parseFloat`, `Math` or `Intl` must
   match a written list of nine, each with what it counts. Anything new fails, whatever its variable is called.
2. **The callers convert nothing on the way**: `Number`, `parseInt` and `parseFloat` are watched while the detail
   (underpaid and overpaid) and the receipt render, and while the create form is submitted. No call holds the amount's digits.
3. The record.

## Boundaries with its neighbours
- **T99, T130** own the list's watch. **T131** owns the values shown. **T133** owns zero decimals. None is repeated.

## Open Questions
- **OQ-T132-1 (owner): tests only?** (a) Yes: the path has no `Number` today. (b) Also give amounts a type of their own, so
  the compiler refuses a conversion. That touches every reader, and no requirement asks for it. **(a) is proposed.**
