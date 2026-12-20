<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T115 · Phase 2 — Task Implementation Brief

## Task
**T115 — Hold after attested reorg** (`tasks.md:216`, R34, L8).

## Purpose
A merchant looking at a receipt sees when its payment has since been put on hold, and is never shown it as plainly
attested.

## Scope
- **In:**
  - the receipt view reads its payment's state and shows a status line;
  - a held entry with a receipt links it;
  - catalogue words;
  - the named suite.
- **Out:**
  - FU-T115-1, the backend transition;
  - client-side caching (T116);
  - naming any reason.

## Inputs
- The built bodies of 00 §3, labelled, together with the live T114 receipt and payment.

## Files to Modify
- `ReceiptScreen.tsx`
- `InvoiceDetailScreen.tsx`
- `catalogue.ts`
- the census pins: the generated-client census gains the second read; the key pin gains the new keys.

## Files to Create
`features/invoices/receiptShowsHoldAfterAttestedReorg.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC5 as in 01. The default is OQ-T115-1 (a) and OQ-T115-2 (a).

## Constraints
- **Reads:** still one of each, with no timer (T114 D5). The payments read starts only after the receipt has loaded,
  because it needs `invoiceUuid`.
- **The status line's words come from `statusKey`.** HELD with a receipt is "On hold", the T111 rule.
- **T114's 35 cases stay green.** The pins of exactly one request change to "the receipt read first" only where the
  frozen brief now allows the second read. Each change is recorded.
- T112's 12 cases stay green unchanged.
- A 404 on the payments read reads the neutral line. It never reads as not found, because the receipt was found.

## Open Questions
OQ-T115-1 and OQ-T115-2 (owner); (a) is proposed for both. FU-T115-1 is backend.
