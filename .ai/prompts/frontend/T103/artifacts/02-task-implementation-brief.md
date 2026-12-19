<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T103 · Phase 2 — Task Implementation Brief

## Task

**T103 — Invoice detail from list** (`tasks.md:198`, R31).

## Purpose

A merchant opens any invoice in their list with one click or one key press.

## Scope

**In:** a `TextLink` "View invoice" in each list row whose id is a valid, unpadded UUID; one catalogue key. **Out:** a
back link (OQ-T103-3); refetching (T110); any change to the detail screen.

## Files to Create

`features/invoices/invoiceDetailOpensFromList.test.tsx`.

## Files to Modify

`features/invoices/InvoicesScreen.tsx` (the link); `i18n/catalogue.ts` (+`invoices.viewLabel`); whichever pins count
the `invoices` keys or each screen's primitives (T98's key-count case, the primitives key pin), each by the one key or
the one primitive.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; `InvoiceDetailScreen.tsx`; `accountUuid.ts`.

## Constraints

- The link's `to` is built only from an id that passed the check; never from a raw string.
- The check is the detail screen's, so the two cannot disagree. If it is shared, it moves to one function both import.

## Open Questions

OQ-T103-1/2/3 for Kimi. Nothing blocks.
