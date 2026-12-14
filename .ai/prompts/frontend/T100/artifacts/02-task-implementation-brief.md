<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T100 · Phase 2 — Task Implementation Brief

## Task

**T100 — Underpayment discrepancy** (`tasks.md:195`, R31).

## Purpose

A merchant opening an underpaid invoice sees what was paid and exactly how much is short.

## Scope

**In:** the invoice detail screen at `/app/invoices/:id` (MERCHANT only); the invoice and payments reads; the
shortfall; `baseUnitDifference`. **Out:** the list's link to the detail (T103); overpayment (T101, which reuses the
screen); the payments list and states (T105+); receipts (T112+).

## Files to Create

`features/invoices/InvoiceDetailScreen.tsx`, `features/invoices/InvoiceDetailRoute.tsx` (or a shared gate),
`features/invoices/underpaymentDiscrepancyShown.test.tsx`.

## Files to Modify

`features/invoices/amount.ts` (`baseUnitDifference`); `app/routes.tsx` (`INVOICE_DETAIL_PATH`, its element);
`catalogue.ts`; T99's `AMOUNT_MODULES`; the route, render-site, key, census and module-state pins as they fail.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`.

## Constraints

- Literal `GET '/api/v1/invoices/{invoiceUuid}'` and `…/payments` with `params.path`.
- Amount arithmetic only through `BigInt` of a validated digit string; never `Number`.
- Design-system primitives only; nothing at module scope that a session writes.

## Open Questions

**OQ-T100-1 (where the shortfall lives)** is the one Kimi, and the owner if they wish, should weigh; it decides T103's
scope too. OQ-T100-2/3 are for Kimi. Nothing blocks.
