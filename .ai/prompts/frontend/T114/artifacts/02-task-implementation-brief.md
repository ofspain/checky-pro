<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T114 · Phase 2 — Task Implementation Brief

## Task
**T114 — Receipt at attestation** (`tasks.md:215`, R34, L8).

## Purpose
A merchant can open an attested payment's signed receipt and read every value that was signed.

## Scope
- **In:**
  - the `receipts/:id` element (a MERCHANT gate and `ReceiptScreen`);
  - an ATTESTED entry's "View receipt" link;
  - catalogue words for the labels and states;
  - the named suite.
- **Out:**
  - a hold after attestation (T115), including whether a HELD-with-receipt entry links;
  - no-cache (T116);
  - verifying the signature in the browser;
  - repairing the local chain.

## Inputs
- The live 200 and 404 bodies (00 §3), copied verbatim into the suite and cited.

## Files to Create
- `features/invoices/ReceiptRoute.tsx`
- `features/invoices/ReceiptScreen.tsx`
- `features/invoices/receiptShowsVerifiableFieldsAtAttested.test.tsx`

## Files to Modify
- `app/routes.tsx` (one element line)
- `InvoiceDetailScreen.tsx` (the link)
- `i18n/catalogue.ts`
- the design-suite key pin, if it enumerates catalogue keys

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC6 as in 01. The default is OQ-T114-1 (a) and OQ-T114-2 (a).

## Constraints
- **One request per visit.** No polling on this screen.
- The id is checked before the request (a uuid shape), as `isInvoiceId` is.
- Problem bodies are read by status, not by their wording.
- T112's 12 cases stay green unchanged: the link renders only at ATTESTED, and its `href` is the only place the uuid
  appears.
- No `Number` on the amount.

## Open Questions
OQ-T114-1 and OQ-T114-2 (owner); (a) is proposed for both.
