<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T98 · Phase 2 — Task Implementation Brief

## Task

**T98 — Invoice list states** (`tasks.md:194`, R31). The first Phase 1b task.

## Purpose

A merchant sees their invoices, newest first, each with its state by name and its amount as a scaled decimal string.

## Scope

**In:** the generated payments client and its boundary-wrapped factory; `/app/invoices` for MERCHANT; the banner link;
the list read, validation and rendering; base-unit scaling. **Out:** discrepancy amounts (T100/T101; the invoice
carries no shortfall, the payment does); detail navigation (T103); create (T104); payments (T105+); backend (FU-T98-1).

## Files to Create

- `libs/ts/api-client/src/generated/payments.ts` (generated, never hand-edited)
- `features/invoices/InvoicesRoute.tsx`, `features/invoices/InvoicesScreen.tsx`, `features/invoices/amount.ts`
- `features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx`

## Files to Modify

`libs/ts/api-client/package.json` (`generate` gains `payments.yaml`) and `src/index.ts` (`createPaymentsClient`, the
payments types); `frontend/src/api/client.ts` (`createPaymentsApi`, the same middleware order); `routes.tsx` (the
`invoices` element); `AuthenticatedLayout.tsx` (the link); `auth/roles.ts` (a MERCHANT check); `catalogue.ts`;
`generatedClientCompiles.test.ts` (reproduce `payments.ts`; the script text); censuses as their failures name them.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- A literal `GET '/api/v1/invoices'` through `createPaymentsApi`; the 401 is the boundary's.
- `amount.ts` touches no `Number`, `parseInt`, `parseFloat` or arithmetic on the amount: string padding and slicing only.
- Design-system primitives only; a generation ref; nothing at module scope.
- `HELD` reads "On hold"; no catalogue word for an invoice state says "pending".

## Open Questions

OQ-T98-1 (scaling built here) and OQ-T98-2 (no symbol) are the ones Kimi should challenge. FU-T98-1 is for the owner
(backend). Nothing blocks.
