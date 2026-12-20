<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T113 · Phase 2 — Task Implementation Brief

## Task
**T113 — Finalized copy** (`tasks.md:214`, R33).

## Purpose
FINALIZED's words stay the spec's words: a change to either the spec or the catalogue fails a case.

## Scope
- **In:** a named suite that derives the phrase from `requirements.md` and `agents.md` and pins the catalogue and the
  render to it.
- **No production change.**
- **Out:** the cases in 00 §1, cited and not restated.

## Inputs
- The spec files, read at test time.
- The live T105 FINALIZED body, duplicated with its capture cited.

## Files to Create
`features/invoices/finalizedShowsReceiptPendingCopy.test.tsx`.

## Files NOT to Modify
Everything else.

## Acceptance Criteria
1. **Extraction:**
   - R33's line and `agents.md`'s FINALIZED sentence each yield exactly one double-quoted phrase containing
     "receipt";
   - the two phrases are equal;
   - `finalizedStatus` equals the phrase with its first letter upper-cased.
2. **Render:**
   - the live FINALIZED entry's status is exactly that string;
   - the entry has exactly one status field.
3. The record.

## Constraints
- The extraction must fail loudly on no match or more than one match: probe the set, so the assertion is never over
  an empty set.
- Strip nothing: the files are prose, not code.

## Open Questions
None for the owner.
