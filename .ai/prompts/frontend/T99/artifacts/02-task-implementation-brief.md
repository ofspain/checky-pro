<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T99 · Phase 2 — Task Implementation Brief

## Task

**T99 — Invoice amount is a decimal string** (`tasks.md:194`, R31, L7).

## Purpose

Prove that an invoice amount goes from the wire to the screen as a string and nothing else.

## Scope

**In:** the named suite: the end-to-end amount cases, the number spies, the amount-path source scan with its reach
pinned, and the numeric-wire refusal. **Out:** production changes, unless the scan finds a defect; locale grouping
(OQ-T99-3); other amounts (T100+, which the scan will make add themselves).

## Files to Create

`features/invoices/invoiceAmountRenderedAsDecimalStringOnly.test.tsx`.

## Files to Modify

None expected.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- The scan strips comments before matching (a rule's own explanation must not trip it).
- Every negative assertion is paired with a sentinel that proves its selector matches something.
- Spies are scoped to the render and restored after.

## Open Questions

OQ-T99-1 (test-only) and OQ-T99-2 (meaning of "as received") are the ones Kimi should challenge. Nothing blocks.
