<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T101 · Phase 2 — Task Implementation Brief

## Task

**T101 — Overpayment discrepancy** (`tasks.md:196`, R31).

## Purpose

A merchant opening an overpaid invoice sees what was paid and exactly how much over.

## Scope

**In:** the excess on T100's detail screen; one `invoice.overByLabel` key. **Out:** refunds (no spec); the list
(T103 links to the detail); payment states (T105+).

## Files to Create

`features/invoices/overpaymentDiscrepancyShown.test.tsx`.

## Files to Modify

`features/invoices/InvoiceDetailScreen.tsx` (`discrepancyOf`); `i18n/catalogue.ts` (+1 key); the key pin;
T100's suite only where OQ-T101-2 says.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; `amount.ts` (`baseUnitDifference` already serves both directions).

## Constraints

- `baseUnitDifference(payment.amount, invoice.amount)`; never `Number`.
- T100's strict conditions, mirrored exactly.

## Open Questions

OQ-T101-1/2/3 for Kimi. Nothing blocks.
