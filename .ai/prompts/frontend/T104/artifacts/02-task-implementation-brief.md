<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T104 · Phase 2 — Task Implementation Brief

## Task

**T104 — Invoice create via client** (`tasks.md:199`, R31, L6).

## Purpose

A merchant creates an invoice from the SPA, every byte of it sent through the generated client.

## Scope

**In:** `/app/invoices/new` with chain, token contract, decimals, amount, pay-to and reference; `toBaseUnits`; a
`ChoiceField` primitive (OQ-T104-1); a "New invoice" link on the list; landing on the new invoice. **Out:** token
registry or decimals lookup (no spec); address checksums (server, L8); editing or cancelling an invoice (no endpoint).

## Files to Create

`features/invoices/InvoiceCreateScreen.tsx`, `InvoiceCreateRoute.tsx`, `app/ui/ChoiceField.tsx`,
`features/invoices/invoiceCreateSubmitsThroughGeneratedClient.test.tsx`.

## Files to Modify

`amount.ts` (+`toBaseUnits`); `InvoicesScreen.tsx` (the link); `routes.tsx` (`INVOICE_CREATE_PATH`); `app/ui/index.ts`;
`catalogue.ts`; the pins that count routes, keys, primitives, render sites, readers and `AMOUNT_MODULES`.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; `api/client.ts`; the detail screen.

## Constraints

- `toBaseUnits` by string shifting only; no `Number`, `parseFloat` or `BigInt` division on the amount.
- One POST per submission; a second submit while one is in flight sends nothing.
- No server `title`, `detail` or violation `message` is shown; field names from `violations` only select which of
  our own lines to show.

## Open Questions

OQ-T104-1 (owner, at Phase 4), OQ-T104-2 to -6 for Kimi. Backend: FU-T104-1 (the unexplained 401), FU-T104-2 (bad
address or token → 503, not 400). Nothing blocks.
